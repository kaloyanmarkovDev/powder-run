/* The mountain: shape of the piste, levels, stages, and what stands on the snow.
   s = metres down the hill, x = metres to the right. Pure functions, no graphics. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* d is the difficulty, 0 (first try) to 1 (very hard) */
export const LEVELS = [
  { name: 'First tracks', tip: 'Lean to steer', len: 450, d: 0, theme: 0, mix: 'gate coin' },
  { name: 'Pine alley', tip: 'Lean around the trees', len: 550, d: .08, theme: 0, mix: 'gate coin tree' },
  { name: 'Speed lane', tip: 'Crouch to go fast', len: 700, d: .12, theme: 1, mix: 'coin gate coin tree' },
  { name: 'Log hop', tip: 'Jump over the logs', len: 700, d: .16, theme: 1, mix: 'log coin gate log' },
  { name: 'Kicker park', tip: 'Jump on the ramp edge', len: 800, d: .2, theme: 2, mix: 'ramp coin ramp gate' },
  { name: 'The narrows', tip: 'Arms wide to slow down', len: 800, d: .28, theme: 2, mix: 'tree gate rock tree', narrow: 4 },
  { name: 'Red gates', tip: 'Do not miss a gate', len: 900, d: .34, theme: 1, mix: 'gate gate gate coin' },
  { name: 'Snowman town', tip: 'They do not move. You do.', len: 950, d: .4, theme: 0, mix: 'snowman ramp gate snowman log' },
  { name: 'Whiteout', tip: 'You see less, so look early', len: 950, d: .46, theme: 3, mix: 'gate tree log coin' },
  { name: 'Night run', tip: 'Follow the gold', len: 1100, d: .54, theme: 4, mix: 'coin log gate ramp rock' },
  { name: 'Black diamond', tip: 'Everything at once', len: 1300, d: .68, theme: 2, mix: 'tree gate log ramp rock snowman', narrow: 2 },
  { name: 'The summit line', tip: 'Good luck', len: 1600, d: .85, theme: 4, mix: 'log gate tree ramp rock gate log coin', narrow: 2 },
];
export const STAGE_LEN = 500;
export const STAGES = ['Morning piste', 'Golden ridge', 'Red valley', 'Snowstorm', 'Night slope'];

export class Course {
  /* level: an entry of LEVELS, or null for the endless mountain */
  constructor(level, seed) { this.level = level; this.seed = seed | 0; this.next = 55; this.i = 0; this.side = 1; }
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
    const out = [], end = this.level ? this.level.len - 45 : Infinity;
    while (this.next < Math.min(to, end)) {
      const s = this.next, d = this.diff(s), k = ++this.i, r = n => hash(this.seed, k, n), hw = this.hw(s) - 1.4, cx = this.cx(s);
      const kinds = this.level ? this.level.mix.split(' ') : ['gate', 'coin', 'tree', ...(s > 220 ? ['log', 'ramp'] : []), ...(s > 700 ? ['rock', 'gate', 'log'] : []), ...(s > 1300 ? ['snowman', 'tree', 'rock'] : [])];
      const kind = this.level ? kinds[(k - 1) % kinds.length] : kinds[Math.floor(r(1) * kinds.length)];
      const put = (t, x, ds = 0, o = {}) => out.push({ t, s: s + ds, x: this.cx(s + ds) + clamp(x, -hw - 1, hw + 1), ...o });
      const coins = (x, n, ds = 0, h = 0, dx = 0) => { for (let i = 0; i < n; i++) put('coin', x + dx * i, ds + i * 3.2, { h }); };
      let len = 0;
      if (kind === 'gate') {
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
        const x = (r(2) - .5) * hw * 1.1; put('ramp', x); coins(x, 5, 7, 2.3); len = 24;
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
    const s = row * 6, out = [], c = this.cx(s), w = this.hw(s);
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      if (hash(this.seed + 5, row, i * side) > .72) continue;
      const off = 4.5 + i * 6.5 + hash(row, i * side, 3) * 6;
      out.push({ t: 'pine', s: s + hash(row, i, side + 9) * 5, x: c + side * (w + off), z: .85 + hash(row, i, side) * .95 + i * .05 });
    }
    return out;
  }
}
