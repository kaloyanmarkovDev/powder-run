/* Replays recorded body points through the move detector: node tests/replay.mjs my-moves.json
   Prints, for each guided step, what the game understood. */
import { readFileSync } from 'node:fs';
import { Moves } from '../js/moves.js';
const d = JSON.parse(readFileSync(process.argv[2])), m = new Moves(d.tune), n = d.keep.length;
m.base = { ...d.base };
const by = d.steps.map(() => ({ frames: 0, left: 0, right: 0, tuck: 0, brake: 0, jumps: 0, up: 0 }));
for (const f of d.frames) {
  const lm = Array.from({ length: 33 }, () => [0, 0, 0]); for (let i = 0; i < n; i++) lm[d.keep[i]] = f.slice(2 + i * 3, 5 + i * 3);
  const o = m.update(lm, f[0], d.aspect), q = by[f[1]]; q.frames++;
  q.left = Math.max(q.left, -o.steer); q.right = Math.max(q.right, o.steer); q.tuck = Math.max(q.tuck, o.tuck); q.brake = Math.max(q.brake, o.brake); q.jumps += o.jump; q.up += o.up;
}
console.log('peaks', d.peaks, 'tune', d.tune);
console.table(Object.fromEntries(d.steps.map((s, i) => [s, Object.fromEntries(Object.entries(by[i]).map(([k, v]) => [k, +v.toFixed(2)]))])));
