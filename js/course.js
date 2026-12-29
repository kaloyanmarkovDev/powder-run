/* The mountain: shape of the piste, levels, stages, and what stands on the snow.
   s = metres down the hill, x = metres to the right. Pure functions, no graphics. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* d is the difficulty, 0 (first try) to 1 (very hard) */
export const LEVELS = [
  { name: 'First tracks', tip: 'Lean to steer', len: 450, d: 0, theme: 0, mix: 'gate coin' },
  { name: 'Pine alley', tip: 'Lean around the trees', len: 550, d: .08, theme: 0, mix: 'gate coin tree' },
  { name: 'Speed lane', tip: 'Crouch to go fast. Stay on the bridge!', len: 700, d: .12, theme: 1, mix: 'coin gate power coin tree', cross: [[430, 'cliff']] },
  { name: 'Log hop', tip: 'Jump the logs, and the gap in the bridge', len: 750, d: .16, theme: 1, mix: 'log coin gate log power', cross: [[470, 'broken']] },
  { name: 'Kicker park', tip: 'Strike a pose in the air', len: 850, d: .2, theme: 2, mix: 'ramp coin ramp gate power', cross: [[430, 'river'], [700, 'river']] },
  { name: 'The narrows', tip: 'Arms wide to slow down', len: 800, d: .28, theme: 2, mix: 'tree gate power rock tree', narrow: 4, cross: [[420, 'cliff'], [680, 'cliff']] },
  { name: 'Red gates', tip: 'Do not miss a gate', len: 900, d: .34, theme: 1, mix: 'gate gate power gate coin', cross: [[520, 'cliff']] },
  { name: 'Snowman town', tip: 'They do not move. You do.', len: 950, d: .4, theme: 0, mix: 'snowman ramp deer gate snowman power log', cross: [[560, 'river']] },
  { name: 'Whiteout', tip: 'You see less, so look early', len: 950, d: .46, theme: 3, mix: 'gate tree ball log power coin', cross: [[480, 'broken'], [760, 'cliff']] },
  { name: 'Night run', tip: 'Follow the gold', len: 1100, d: .54, theme: 4, mix: 'coin log deer gate ramp power rock', cross: [[420, 'river'], [800, 'broken']] },
  { name: 'Black diamond', tip: 'Everything at once', len: 1300, d: .68, theme: 2, mix: 'tree gate ball log power ramp rock deer snowman', narrow: 2, cross: [[430, 'broken'], [760, 'river'], [1090, 'cliff']] },
  { name: 'The summit line', tip: 'Good luck', len: 1600, d: .85, theme: 4, mix: 'log gate deer tree ramp ball rock power gate log coin', narrow: 2, cross: [[400, 'cliff'], [720, 'broken'], [1050, 'river'], [1380, 'broken']] },
];
export const STAGE_LEN = 500;
export const STAGES = ['Morning piste', 'Golden ridge', 'Red valley', 'Snowstorm', 'Night slope'];

export class Course {
  /* level: an entry of LEVELS, or null for the endless mountain */
  constructor(level, seed) { this.level = level; this.seed = seed | 0; this.next = 55; this.i = 0; this.side = 1; this.xs = []; this.xn = 340; this.xi = 0; this.plan(900); }

  /* ---- gorges and rivers. Each has a near edge s0 and a far edge s1, and a straight bridge between them.
     y() stays the height of the hill as if nothing were missing: the bridges lie on it. solid() says if there is something to stand on. */
  plan(to) {
    const make = (s0, kind) => {
      const d = this.diff(s0), v = this.cruise(s0), r = n => hash(this.seed + 77, this.xi, n), X = { i: this.xi++, kind, s0, off: 0, d };
      X.w = mix(3.3, 2.1, d); X.depth = kind === 'river' ? 3.9 : 34;
      const len = kind === 'river' ? clamp(v * .74, 10, 17) : kind === 'broken' ? 17 + v * .5 : 19 + r(1) * 6 + d * 7; X.s1 = s0 + len;
      if (kind === 'river') { const o = this.hw(s0) * .5, side = r(2) > .5 ? 1 : -1; X.off = side * o; X.kick = -side * o; X.w = mix(2.6, 1.9, d); }
      if (kind === 'broken') { const g = v * .42; X.g0 = s0 + (len - g) * .52; X.g1 = X.g0 + g; }
      X.a = this.cx(s0); X.b = this.cx(X.s1); this.xs.push(X); return X;
    };
    if (this.level) { if (!this.planned) { this.planned = 1; for (const [s, k] of this.level.cross || []) make(s, k); } return; }
    while (this.xn < to) {
      const k = this.xi, s = this.xn, d = this.diff(s), kind = k < 3 ? ['cliff', 'river', 'broken'][k] : ['cliff', 'river', 'broken', 'broken', 'river'][Math.floor(hash(this.seed, k, 41) * 5)];
      const X = make(s, kind); this.xn = X.s1 + mix(330, 240, d) + hash(this.seed, k, 42) * 170;
    }
    while (this.xs.length && this.xs[0].s1 < to - 1100) this.xs.shift();
  }
  /* the crossing at s, or the next one within `ahead` metres */
  cross(s, ahead = 0) { for (const X of this.xs) if (s < X.s1 && s + ahead > X.s0) return X; return null; }
  /* middle of the bridge */
  bx(X, s) { return mix(X.a, X.b, (s - X.s0) / (X.s1 - X.s0)) + X.off; }
  /* 1 on snow or planks, 0 over a gap in the bridge, -1 beside the bridge */
  solid(x, s) { const X = this.cross(s); if (!X || s <= X.s0) return 1; if (Math.abs(x - this.bx(X, s)) > X.w + .2) return -1; return X.g0 && s > X.g0 && s < X.g1 ? 0 : 1; }
  /* safety nets lead to a bridge over a cliff: half the free width at s, or null */
  net(s) { const X = this.cross(s, 24.5); if (!X || X.kind === 'river' || s > X.s0 || s < X.s0 - 24.01) return null; const t = (s - X.s0 + 24) / 24; return { x: mix(this.cx(X.s0 - 24), this.bx(X, X.s0), t), w: mix(this.hw(X.s0 - 24) + .3, X.w + .1, t), X }; }
  diff(s) { return this.level ? clamp(this.level.d + s / this.level.len * .08, 0, 1) : 1 - Math.exp(-Math.max(0, s) / 3300); }
  stage(s) { return Math.floor(Math.max(0, s) / STAGE_LEN); }
  theme(s) { return this.level ? this.level.theme : this.stage(s) % 5; }
  cruise(s) { return mix(12.5, 27, this.diff(s)); }

  cx(s) {
    if (s < 0) return 0;
    const p = this.seed % 17, a = clamp(s / 200, 0, 1) * (this.level ? mix(9, 20, this.level.d) : mix(9, 20, clamp(s / 4000, 0, 1)));
    return a * (Math.sin(s / 92 + p) - Math.sin(p) + .5 * (Math.sin(s / 49 + p * 2) - Math.sin(p * 2)));
  }
  hw(s) { const n = this.level?.narrow || 0; return mix(12, 7.5, this.diff(s)) - n * .5 + Math.sin(s / 63) * .8; }
  /* snow height; the hill drops one metre in four */
  y(x, s, cx = this.cx(s), hw = this.hw(s)) {
    const d = Math.abs(x - cx) - hw;
    let h = -.25 * s + 1.3 * Math.sin(s / 37) + .5 * Math.sin(s / 17 + 1);
    if (d > 0) { const e = Math.min(d, 60); h += .06 * e + .011 * e * e + Math.min(1, d / 3) * (.45 + .4 * Math.sin(x * .45 + s * .21) * Math.sin(s * .33)); }
    return h;
  }

  /* everything between the last call and `to` metres, in order */
  fill(to) {
    this.plan(to + 700); const out = [], end = this.level ? this.level.len - 45 : Infinity;
    while (this.next < Math.min(to, end)) {
      const s = this.next, d = this.diff(s), k = ++this.i, r = n => hash(this.seed, k, n), hw = this.hw(s) - 1.4, cx = this.cx(s);
      const kinds = this.level ? this.level.mix.split(' ') : ['gate', 'coin', 'tree', ...(s > 220 ? ['log', 'ramp'] : []), ...(s > 700 ? ['rock', 'gate', 'log'] : []), ...(s > 600 ? ['deer'] : []), ...(s > 1000 ? ['ball'] : []), ...(s > 1300 ? ['snowman', 'tree', 'rock', 'ramp'] : [])];
      let kind = this.level ? kinds[(k - 1) % kinds.length] : kinds[Math.floor(r(1) * kinds.length)];
      const put = (t, x, ds = 0, o = {}) => out.push({ t, s: s + ds, x: this.cx(s + ds) + clamp(x, -hw - 1, hw + 1), ...o });
      const coins = (x, n, ds = 0, h = 0, dx = 0) => { for (let i = 0; i < n; i++) put('coin', x + dx * i, ds + i * 3.2, { h }); };
      let len = 0;
      /* a crossing ahead: first only gold, then a clear run to the edge, then the crossing itself */
      const X = this.xs.find(q => q.s1 + 14 > s && q.s0 < s + 125);
      if (X && s > X.s0 - 56) {
        const lane = (l, h, a, n, g) => { for (let i = 0; i < n; i++) out.push({ t: 'coin', s: a + i * g, x: l(a + i * g), h }); }, mid = q => this.bx(X, q), L = X.s1 - X.s0;
        out.push({ t: 'cross', s: X.s0, x: X.a, X });
        if (X.kind === 'river') { const kx = this.cx(X.s0 - 2.6) + X.kick; out.push({ t: 'ramp', s: X.s0 - 2.6, x: kx, X }); lane(q => mix(kx, this.cx(X.s1 + 4) + X.kick * .8, (q - X.s0) / (L + 4)), 2.7, X.s0 + 2, 4, L / 4.5); lane(mid, 0, X.s0 + 2, 3, L / 4); }
        else if (X.kind === 'broken') { lane(mid, 0, X.s0 + 1.5, 2, 3); lane(mid, 1.35, X.g0 + .6, 3, (X.g1 - X.g0 - 1.2) / 2); }
        else lane(mid, 0, X.s0 + 1, Math.floor(L / 3.4), 3.4);
        out.sort((a, b) => a.s - b.s); this.next = X.s1 + 15 + this.cruise(s) * .5; continue;
      }
      if (X) kind = X.s0 - s > 92 ? 'coin' : 'none';
      else if (!this.level && s > (this.pw || 240)) { kind = 'power'; this.pw = s + 300 + r(70) * 220; }
      if (kind === 'none') { this.next = X.s0 - 55.9; continue; }
      if (kind === 'power') {
        const x = (r(2) - .5) * hw * 1.2; put('power', x, 0, { k: ['shield', 'magnet', 'boost'][Math.floor(r(3) * 3)] }); len = 8;
      } else if (kind === 'deer') {
        /* they step out of the forest when you come near; `to` is where they are when you get there */
        const n = 1 + (d > .25) + (d > .6), dir = r(2) > .5 ? 1 : -1, to = (r(3) - .5) * hw; for (let i = 0; i < n; i++) put('deer', 0, i * 5.5 + r(5 + i) * 2, { dir, to: to - dir * i * 1.6, z: 1.05 + r(9 + i) * .25, buck: r(13 + i) > .45 }); len = n * 6 + 8;
      } else if (kind === 'ball') {
        const n = 2 + (d > .45), dir = r(2) > .5 ? 1 : -1; for (let i = 0; i < n; i++) put('ball', 0, i * 13, { dir: i % 2 ? -dir : dir, to: (r(3 + i) - .5) * hw * 1.1, z: .85 + r(9 + i) * .55 }); len = n * 13;
      } else if (kind === 'gate') {
        const n = 2 + (r(2) > .5) + (d > .4), gap = mix(26, 34, d), w = mix(3.3, 2.3, d);
        for (let i = 0; i < n; i++) { this.side *= -1; put('gate', this.side * hw * mix(.28, .62, Math.min(1, d + r(3 + i) * .35)), i * gap, { w, red: i % 2 === 0 }); }
        len = (n - 1) * gap;
      } else if (kind === 'coin') {
        const x = (r(2) - .5) * hw * 1.4, to = (r(3) - .5) * hw * 1.4; coins(x, 8, 0, 0, (to - x) / 8); len = 26;
      } else if (kind === 'log') {
        const n = 1 + (d > .35 && r(2) > .4) + (d > .7 && r(4) > .5);
        for (let i = 0; i < n; i++) { const c = this.cx(s + i * 30); out.push({ t: 'log', s: s + i * 30, x: c, w: this.hw(s + i * 30) + 1.5 }); coins((r(5) - .5) * hw, 1, i * 30, 1.5); }
        len = (n - 1) * 30;
      } else if (kind === 'ramp') {
        const x = (r(2) - .5) * hw * 1.1; put('ramp', x); coins(x, 5, 8, 2.9); len = 32;
      } else {
        /* trees, rocks or snowmen in rows, always with a gap wide enough to ski through */
        const rows = 1 + Math.round(d * 2 + r(2)), gapW = mix(4.6, 2.7, d), ds = mix(24, 30, d); let g = (r(3) - .5) * hw * 1.2;
        for (let j = 0; j < rows; j++) {
          const n = Math.round(mix(1.6, 4.4, d)); g = clamp(g + (r(9 + j) - .5) * hw, -hw + gapW, hw - gapW);
          for (let i = 0; i < n; i++) {
            const x = mix(-hw, hw, (i + .15 + .7 * r(20 + j * 9 + i)) / n);
            if (Math.abs(x - g) > gapW) put(kind, x, j * ds + (r(60 + j * 9 + i) - .5) * 5, { z: .8 + r(90 + i) * .5 });
          }
          if (r(40 + j) > .4) coins(g, 3, j * ds - 3);
        }
        len = (rows - 1) * ds;
      }
      this.next = s + len + this.cruise(s) * mix(2.5, 1.35, d);
    }
    return out;
  }
  /* forest beside the piste for one 6 m strip; far enough out to be scenery, close enough to be a wall */
  forest(row) {
    const s = row * 6, out = [], c = this.cx(s), w = this.hw(s); this.plan(s + 700); if (this.xs.some(X => s + 6 > X.s0 - 9.6 && s < X.s1 + 9.6)) return out;
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      if (hash(this.seed + 5, row, i * side) > .72) continue;
      const off = 4.5 + i * 6.5 + hash(row, i * side, 3) * 6;
      out.push({ t: 'pine', s: s + hash(row, i, side + 9) * 5, x: c + side * (w + off), z: .85 + hash(row, i, side) * .95 + i * .05 });
    }
    return out;
  }
}
