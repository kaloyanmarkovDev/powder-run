/* Tricks in the air. You strike a pose with your body, the skier does the trick, and the landing pays out.
   No graphics here, so it can be tested. */
export const TRICKS = { star: ['Star', 120], eagle: ['Spread eagle', 160], tuck: ['Tuck grab', 120], spin: ['360', 300], flip: ['Backflip', 500] };
const HOLD = { star: .1, eagle: .12, tuck: .13, spin: .14 };

export class Air {
  /* big: thrown by a ramp, high enough for spins and flips */
  constructor(big, pose) { this.big = big; this.list = []; this.t = {}; this.fresh = {}; this.look(pose); this.turn = null; this.spin = 0; this.flip = 0; this.time = 0; }
  poses(i) { return { star: !!i.up, eagle: i.brake > .5 && !i.up, tuck: i.tuck > .55, spin: Math.abs(i.steer) > .55 }; }
  /* a pose you already held on the snow does not count until you let go of it */
  look(i) { const p = this.poses(i); for (const k in p) if (!p[k]) this.fresh[k] = true; return p; }
  /* left: seconds until the landing. Returns the name of a trick that starts now */
  update(dt, i, h, left) {
    this.time += dt; const p = this.look(i); let got = null;
    if (this.turn) { const a = this.turn; a.p = Math.min(1, a.p + dt / a.len); const e = a.p * a.p * (3 - 2 * a.p) * Math.PI * 2; if (a.k === 'spin') this.spin = a.p < 1 ? e * a.dir : 0; else this.flip = a.p < 1 ? e : 0; if (a.p >= 1) this.turn = null; }
    if (h < .22) return null;
    for (const k in HOLD) {
      this.t[k] = p[k] && this.fresh[k] ? (this.t[k] || 0) + dt : 0; if (this.t[k] < HOLD[k] || got) continue;
      let n = k; if (k === 'tuck' && this.big && this.list.includes('star') && left > .5) n = 'flip';
      if (n === 'spin' && (!this.big || left < .5)) continue; if (this.list.includes(n) || ((n === 'spin' || n === 'flip') && this.turn)) continue;
      /* a turn is always finished before the skis touch the snow */
      if (n === 'spin' || n === 'flip') this.turn = { k: n, p: 0, dir: Math.sign(i.steer) || 1, len: Math.min(.85, left * .85) };
      this.list.push(n); this.fresh[k] = false; got = n;
    }
    return got;
  }
  get names() { return this.list.map(k => TRICKS[k][0]).join(' + '); }
  /* every extra trick in the same jump makes all of them worth more */
  get points() { return this.list.reduce((s, k) => s + TRICKS[k][1], 0) * Math.max(1, this.list.length); }
}
