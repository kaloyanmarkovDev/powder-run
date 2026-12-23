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
    this.base = null; this.hold = []; this.f = {}; this.t = 0; this.prev = null; this.past = []; this.quick = [];
    this.armed = true; this.jumpAt = -1e9; this.seenAt = -1e9; this.raw = null; this.out = { ...REST };
  }

  /* smoothed, mirrored body points; null when the shoulders cannot be seen */
  body(lm, dt, aspect) {
    if (!lm || lm.length < 25) return null;
    const p = i => ({ x: (1 - lm[i][0]) * aspect, y: lm[i][1], v: lm[i][2] ?? 1 });
    const a = p(LM.shL), b = p(LM.shR);
    if (a.v < .5 || b.v < .5) return null;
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
      this.prev = null; this.armed = true;
    }
    return { seen: true, p, hips: b.hips, near: b.w > .42, far: b.w < .07 };
  }

  update(lm, t, aspect) {
    const dt = clamp((t - this.t) / 1000, .001, 1); this.t = t;
    const b = this.body(lm, dt, aspect), B = this.base;
    if (!b || !B) { this.prev = null; return this.out = { ...REST, lost: t - this.seenAt }; }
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

    /* jump: the head goes above its normal height quickly, and the shoulders went up with it in the last moment.
       Raising the arms lifts only the shoulders; looking up lifts only the head. */
    let jump = false;
    const past = this.past; past.push([t, b.y]); while (t - past[0][0] > 450) past.shift();
    const other = (Math.max(...past.map(q => q[1])) - b.y) / w;
    const v = this.prev ? (rise - this.prev.rise) / dt : 0;
    this.vel = (this.vel || 0) * .4 + v * .6;
    if (rise < this.tune.jump * .5) this.armed = true;
    if (this.armed && rise > this.tune.jump && other > this.tune.jump * .65 && this.vel > .6 && t - this.jumpAt > 450) {
      jump = true; this.armed = false; this.jumpAt = t;
    }
    /* faster check on the unsmoothed points: just off the normal height, but head and shoulders both shooting up */
    const y = lm[LM.nose][1], sy = (lm[LM.shL][1] + lm[LM.shR][1]) / 2, q = this.quick; q.push([t, y, sy]); while (q.length > 3) q.shift();
    if (!jump && this.armed && q.length > 2 && t - this.jumpAt > 450) {
      const s = (t - q[0][0]) / 1000, vn = (q[0][1] - y) / w / s, vs = (q[0][2] - sy) / w / s, low = (Math.max(...past.map(p => p[1])) - sy) / w;
      if ((B.ny - y) / w > this.tune.jump * .4 && vn > 1.7 && vs > 1.5 && vn < 14 && low > this.tune.jump * .4) { jump = true; this.armed = false; this.jumpAt = t; }
    }
    this.prev = { rise };

    /* follow slow drifting (shuffling a little on the spot) without eating real moves */
    if (Math.abs(steer) < .3 && tuck < .1 && !up && brake < .1 && Math.abs(rise) < .12) {
      const k = 1 - Math.exp(-dt / 9);
      B.x += (b.x - B.x) * k; B.y += (b.y - B.y) * k; B.w += (b.w - B.w) * k; B.ny += (b.ny - B.ny) * k;
      if (hips) { B.hy += (b.hy - B.hy) * k; B.lean += (b.x - b.hx - B.lean) * k; }
    }
    const ang = (p, q) => Math.atan2(q.x - p.x, q.y - p.y);
    const arm = a => a.w.v > .4 && a.e.v > .4 ? [ang(a.s, a.e), ang(a.e, a.w)] : null;
    this.raw = { steer: s, drop, rise, other, brake, up };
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
