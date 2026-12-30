/* Turns body landmarks into ski moves. No DOM and no camera here, so it can be tested on recorded data.
   Landmarks: MediaPipe pose order, [x, y, visibility], x and y from 0 to 1.
   Everything is measured in the player's own shoulder widths ("sw"), so distance from the camera does not matter. */
export const LM = { nose: 0, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* One Euro filter: calm when you stand still, quick when you move */
class Euro {
  constructor(min = 1.7, beta = 3.5) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  at(v, dt) {
    if (this.x === null || dt > .5) { this.x = v; this.dx = 0; return v; }
    const a = c => { const r = 2 * Math.PI * c * dt; return r / (r + 1); };
    this.dx += a(1.5) * ((v - this.x) / dt - this.dx);
    this.x += a(this.min + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}

export const DEFAULT_TUNE = { v: 2, steer: 1.2, tuck: .55, jump: .17 };
const REST = { steer: 0, tuck: 0, brake: 0, up: false, jump: false, arms: null };

export class Moves {
  constructor(tune) { this.tune = { ...DEFAULT_TUNE, ...tune }; this.sense = 1; this.reset(); }

  reset() {
    this.base = null; this.hold = []; this.f = {}; this.t = 0; this.quick = []; this.stood = []; this.calm = []; this.still = null; this.hop = 0;
    this.armed = true; this.jumpAt = -1e9; this.seenAt = -1e9; this.raw = null; this.out = { ...REST };
  }

  /* smoothed, mirrored body points; null when the shoulders cannot be seen */
  body(lm, dt, aspect) {
    if (!lm || lm.length < 25) return null;
    const p = i => ({ x: (1 - lm[i][0]) * aspect, y: lm[i][1], v: lm[i][2] ?? 1 });
    const a = p(LM.shL), b = p(LM.shR);
    if (a.v < .35 || b.v < .35) return null;
    const s = (k, v) => (this.f[k] ||= new Euro()).at(v, dt);
    const hl = p(LM.hipL), hr = p(LM.hipR), hips = hl.v > .5 && hr.v > .5 && hl.y < 1.02 && hr.y < 1.02;
    if (!hips) { delete this.f.hx; delete this.f.hy; }
    return {
      x: s('sx', (a.x + b.x) / 2), y: s('sy', (a.y + b.y) / 2), w: s('w', Math.hypot(a.x - b.x, a.y - b.y)),
      hips, hx: hips ? s('hx', (hl.x + hr.x) / 2) : 0, hy: hips ? s('hy', (hl.y + hr.y) / 2) : 0,
      tilt: s('tl', b.y - a.y), ny: s('ny', p(LM.nose).y),
      L: { s: a, e: p(LM.elL), w: p(LM.wrL) }, R: { s: b, e: p(LM.elR), w: p(LM.wrR) }
    };
  }

  /* Stand still for about a second. Returns progress from 0 to 1. */
  calibrate(lm, t, aspect) {
    const dt = clamp((t - this.t) / 1000, .001, 1); this.t = t;
    const b = this.body(lm, dt, aspect);
    if (!b) { this.hold = []; return { seen: false, p: 0 }; }
    this.seenAt = t;
    const h = this.hold;
    h.push({ t, x: b.x, y: b.y, w: b.w, ny: b.ny, hips: b.hips, hx: b.hx, hy: b.hy, tilt: b.tilt });
    while (h.length && t - h[0].t > 1300) h.shift();
    const avg = k => h.reduce((s, q) => s + q[k], 0) / h.length;
    const mx = avg('x'), my = avg('y'), w = avg('w');
    if (h.some(q => Math.abs(q.x - mx) > .12 * w || Math.abs(q.y - my) > .12 * w)) h.splice(0, Math.ceil(h.length / 2));
    const p = h.length > 2 ? clamp((t - h[0].t) / 1100, 0, 1) : 0;
    if (p >= 1) {
      const hp = h.filter(q => q.hips), hips = hp.length > h.length * .7, ha = k => hp.reduce((s, q) => s + q[k], 0) / hp.length;
      this.base = { x: mx, y: my, w, ny: avg('ny'), tilt: avg('tilt'), hips, lean: hips ? mx - ha('hx') : 0, hy: hips ? ha('hy') : 0 };
      this.armed = true; this.quick = []; this.calm = []; this.still = [t, avg('ny'), my]; this.stood = h.map(q => [q.t, q.ny, q.y]);
    }
    return { seen: true, p, hips: b.hips, near: b.w > .42, far: b.w < .07 };
  }

  /* A jump is head and shoulders shooting up together, above the height where the player last stood still. It does not use the calibration: people step closer, step back and slouch while playing.
     Looking up lifts only the head, raising the arms only the shoulders, and standing up from a crouch ends at
     the normal height. */
  leap(lm, t, w) {
    const y = lm[LM.nose][1], sy = (lm[LM.shL][1] + lm[LM.shR][1]) / 2, q = this.quick, m = this.stood; q.push([t, y, sy]); while (q.length > 4) q.shift();
    if (!m.length || t - m[m.length - 1][0] > 60) m.push([t, y, sy]); while (t - m[0][0] > 4000) m.shift();
    const level = i => { const a = m.map(p => p[i]).sort((a, b) => a - b); return a[Math.floor(a.length * .25)]; }, B = this.base, still = this.still && t - this.still[0] < 2500; let hy = still ? this.still[1] : level(1), hs = still ? this.still[2] : level(2);
    /* after a long, deep crouch the last seconds say nothing about standing */
    if (hy - B.ny > .62 * w) { hy = B.ny; hs = B.y; }
    this.hop = Math.min((hy - y) / w, (hs - sy) / w * 1.2);
    /* the best speed of the last moment, each over 45 ms or more, so one shaky picture does not count */
    let vn = -9, vs = -9; for (let e = q.length - 1; e > 0 && (e > q.length - 3 && t - q[e][0] < 130); e--) for (let i = e - 1; i >= 0; i--) { const s = (q[e][0] - q[i][0]) / 1000; if (s < .045) continue; if (s < .4) { const a = (q[i][1] - q[e][1]) / w / s, b = (q[i][2] - q[e][2]) / w / s; if (Math.min(a, b * 1.25) > Math.min(vn, vs * 1.25)) { vn = a; vs = b; } } break; }
    if (q.length > 1 && y > q[q.length - 2][1]) { this.armed = true; return false; }
    /* from a half crouch only a real take-off counts; standing up is slower */
    if (hy - B.ny > .28 * w && vn < 2.6) return false;
    const lift = this.tune.jump * .4; if (!this.armed || t - this.jumpAt < 420 || this.hop < lift) return false;
    if (vn > 1.25 && vs > 1 && vn < 16 || this.hop > this.tune.jump * 1.3 && vn > .7 && vs > .5) { this.armed = false; this.jumpAt = t; return true; }
    return false;
  }

  /* Keep the neutral position up to date while the player stands quietly */
  settle(b, t, dt, o) {
    const B = this.base, c = this.calm; c.push([t, b.ny, b.w, b.x, b.y]); while (t - c[0][0] > 700) c.shift(); 
    const span = i => Math.max(...c.map(p => p[i])) - Math.min(...c.map(p => p[i])), quiet = t - c[0][0] > 550 && span(1) < .09 * B.w && span(3) < .14 * B.w, size = b.w / B.w; if (!quiet) return;
    const mid = i => c.map(p => p[i]).sort((a, b) => a - b)[c.length >> 1]; this.still = [t, mid(1), mid(4)]; if (o.up || o.brake > .1) return;
    /* a new body size means a step to or from the camera: learn the new place at once. Nobody can stay in the air
       either. A small dip is a slouch and fades slowly; a real crouch has to last */
    const moved = Math.abs(size - 1) > .055, tau = moved || o.rise > .07 ? .45 : o.rise < -.62 ? 150 : o.rise < -.12 ? 7 : 3, k = 1 - Math.exp(-dt / tau), kx = moved ? k : Math.abs(o.steer) < .3 ? 1 - Math.exp(-dt / 9) : 0;
    B.y += (b.y - B.y) * k; B.ny += (b.ny - B.ny) * k; B.w += (b.w - B.w) * Math.max(kx, k * .3); B.x += (b.x - B.x) * kx; if (o.hips) { B.hy += (b.hy - B.hy) * k; B.lean += (b.x - b.hx - B.lean) * kx; }
  }

  update(lm, t, aspect) {
    const dt = clamp((t - this.t) / 1000, .001, 1); this.t = t;
    const b = this.body(lm, dt, aspect), B = this.base;
    if (!b || !B) { return this.out = { ...REST, lost: t - this.seenAt }; }
    this.seenAt = t;
    const w = B.w, shift = (b.x - B.x) / w, rise = (B.ny - b.ny) / w;
    /* the head is the steadiest point (shoulders wander when the legs are out of the picture), so a crouch needs both */
    const drop = Math.min((b.y - B.y) / w, -rise * 1.15);
    const hips = b.hips && B.hips;

    /* steer: leaning counts most, stepping sideways also works */
    const s = hips ? .45 * shift + ((b.x - b.hx) - B.lean) / w : 1.35 * shift + .4 * (b.tilt - B.tilt) / w;
    const dead = .05, eff = Math.sign(s) * Math.max(0, Math.abs(s) - dead);
    /* a curve: small leans steer gently, only a big lean turns hard */
    const x = clamp(eff * this.tune.steer * this.sense, -1, 1), steer = Math.sign(x) * Math.pow(Math.abs(x), 1.5);

    /* arms, seen as in a mirror: the player's right is on the right */
    const ok = b.L.w.v > .4 && b.R.w.v > .4;
    const outR = (b.R.w.x - b.R.s.x) / w, outL = (b.L.s.x - b.L.w.x) / w;
    const level = q => Math.abs(q.w.y - q.s.y) / w < .85;
    const brake = ok && level(b.L) && level(b.R) ? clamp((Math.min(outR, outL) - .65) / .4, 0, 1) : 0;
    const up = ok && b.L.w.y < b.ny - .15 * w && b.R.w.y < b.ny - .15 * w;

    const tuck = brake > .3 || up ? 0 : clamp((drop - .16) / Math.max(.15, this.tune.tuck - .16), 0, 1);

    const jump = this.leap(lm, t, b.w);

    this.settle(b, t, dt, { steer, up, brake, rise, hips });
    const ang = (p, q) => Math.atan2(q.x - p.x, q.y - p.y);
    const arm = a => a.w.v > .4 && a.e.v > .4 ? [ang(a.s, a.e), ang(a.e, a.w)] : null;
    this.raw = { steer: s, drop, rise: this.hop, brake, up };
    return this.out = { steer, tuck, brake, up, jump, arms: { L: arm(b.L), R: arm(b.R) }, lost: 0 };
  }
}

/* Fit the thresholds to one player from the peaks of a guided move check */
export function fitTune(pk) {
  const t = { ...DEFAULT_TUNE };
  const s = Math.min(pk.left || 0, pk.right || 0);
  if (s > .15) t.steer = clamp(1 / (1.05 * s), .7, 2);
  if (pk.tuck > .25) t.tuck = clamp(pk.tuck * .8, .32, 1.1);
  if (pk.jump > .12) t.jump = clamp(pk.jump * .5, .1, .26);
  return t;
}
