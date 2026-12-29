import test from 'node:test';
import assert from 'node:assert/strict';
import { Air } from '../js/tricks.js';
const no = { steer: 0, tuck: 0, brake: 0, up: false };
/* plan: [until, pose]... in a flight of T seconds */
function fly(big, T, plan, start = no) { const a = new Air(big, start); let spun = 0; for (let t = 0; t < T; t += 1 / 60) { a.update(1 / 60, { ...no, ...(plan.find(([u]) => t < u) || [0, {}])[1] }, 1, T - t); spun = Math.max(spun, Math.abs(a.spin), a.flip); } return { a, spun }; }
test('poses become tricks, once each', () => { const { a } = fly(false, .9, [[.35, { up: true }], [.45, {}], [.9, { brake: 1 }]]); assert.deepEqual(a.list, ['star', 'eagle']); assert.equal(a.points, 560); });
test('a tuck held since the snow is not a grab', () => { assert.deepEqual(fly(false, .9, [[.9, { tuck: 1 }]], { ...no, tuck: 1 }).a.list, []); assert.deepEqual(fly(false, .9, [[.2, {}], [.9, { tuck: 1 }]], { ...no, tuck: 1 }).a.list, ['tuck']); });
test('spins need a ramp and are finished before landing', () => {
  assert.deepEqual(fly(false, .9, [[.9, { steer: 1 }]]).a.list, []);
  for (const T of [1.1, 1.5, 1.9]) { const { a, spun } = fly(true, T, [[T * .2, {}], [T, { steer: -1 }]]); assert.deepEqual(a.list, ['spin']); assert.ok(spun > 5.5); assert.equal(a.spin, 0); }
});
test('hands up, then crouch: backflip', () => { const { a, spun } = fly(true, 1.6, [[.1, {}], [.4, { up: true }], [1.6, { tuck: 1 }]]); assert.deepEqual(a.list, ['star', 'flip']); assert.ok(spun > 5.5 && a.flip === 0); });
test('too low or too late: nothing starts', () => { const a = new Air(true, no); for (let i = 0; i < 60; i++) a.update(1 / 60, { ...no, up: true }, .1, .1); assert.deepEqual(a.list, []); });
