import test from 'node:test';
import assert from 'node:assert/strict';
import { Moves, fitTune } from '../js/moves.js';

/* a stick figure in metres, seen by a 4:3 camera; small noise like a real tracker */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
function pose({ x = 0, lean = 0, down = 0, up = 0, arms = 'rest', shrug = 0, headFix = false, nod = 0, hips = true, scale = .32 } = {}) {
  const A = 4 / 3, lm = Array.from({ length: 33 }, () => [.5, .5, 0]);
  const put = (i, mx, my, v = .95) => { lm[i] = [1 - ((mx * scale) / A + .5) + rnd() * .003, .95 - my * scale + rnd() * .003, v]; };
  const hy = .95 - down * .7 + up, sy = hy + .5 * Math.cos(lean) - down * .3 + shrug, sx = x + .5 * Math.sin(lean);
  put(0, sx + .1 * Math.sin(lean), sy + .22 + nod - shrug * (headFix ? 1 : .6));
  put(23, x - .13, hy, hips ? .9 : .1); put(24, x + .13, hy, hips ? .9 : .1);
  const w = { rest: [.08, -.45], wide: [.52, 0], high: [.08, .55] }[arms];
  for (const [s, e, h, d] of [[11, 13, 15, -1], [12, 14, 16, 1]]) {
    put(s, sx + d * .18, sy); put(e, sx + d * (.18 + w[0] / 2), sy + w[1] / 2); put(h, sx + d * (.18 + w[0]), sy + w[1]);
  }
  return lm;
}
function player(opt = {}) {
  const m = new Moves(); let t = 0; const A = 4 / 3;
  for (let i = 0; i < 60 && !m.base; i++) m.calibrate(pose(opt), t += 33, A);
  assert.ok(m.base, 'calibrates while standing still');
  return { m, run(fn, ms) { const o = []; for (let k = 0; k < ms; k += 33) o.push(m.update(pose({ ...opt, ...fn(k / ms) }), t += 33, A)); return o; } };
}
const last = a => a[a.length - 1], jumps = a => a.filter(o => o.jump).length, ease = (p, v) => Math.min(1, p * 2) * v;

for (const [name, opt] of [['hips visible', {}], ['hips hidden', { hips: false }], ['far away', { scale: .2 }]]) {
  test('standing still does nothing: ' + name, () => {
    const o = player(opt).run(() => ({}), 5000);
    assert.equal(jumps(o), 0); assert.ok(o.every(q => Math.abs(q.steer) < .15 && q.tuck < .1 && q.brake === 0 && !q.up));
  });
  test('lean left and right: ' + name, () => {
    assert.ok(last(player(opt).run(p => ({ lean: ease(p, .32) }), 900)).steer > .5);
    assert.ok(last(player(opt).run(p => ({ lean: ease(p, -.32) }), 900)).steer < -.5);
  });
  test('a small hop is one jump: ' + name, () => {
    const o = player(opt).run(p => ({ up: Math.max(0, .14 * Math.sin(Math.PI * (p * 3 - 1))) * (p > .33 && p < .67) }), 1200);
    assert.equal(jumps(o), 1);
  });
  test('crouch is a tuck and standing up is not a jump: ' + name, () => {
    const p = player(opt), o = p.run(k => ({ down: ease(k, .35) }), 900);
    assert.ok(last(o).tuck > .8); assert.equal(jumps(o), 0);
    assert.equal(jumps(p.run(k => ({ down: .35 * Math.max(0, 1 - k * 4) }), 900)), 0);
  });
  test('arms wide brakes, arms up does not jump: ' + name, () => {
    assert.ok(last(player(opt).run(() => ({ arms: 'wide' }), 500)).brake > .8);
    const o = player(opt).run(p => ({ arms: 'high', shrug: ease(p, .05) }), 700);
    assert.ok(last(o).up); assert.equal(jumps(o), 0);
  });
}
test('shoulders that wander while the head is still do not crouch the skier, and jumps still work', () => {
  const p = player(), o = p.run(k => ({ shrug: -.09 * Math.min(1, k * 3), headFix: true }), 3000);
  assert.ok(o.every(q => q.tuck < .15)); 
  assert.equal(jumps(p.run(k => ({ shrug: -.09, headFix: true, up: Math.max(0, .14 * Math.sin(Math.PI * (k * 3 - 1))) * (k > .33 && k < .67) }), 1200)), 1);
});
test('a small lean turns gently', () => {
  const o = last(player().run(k => ({ lean: ease(k, .12) }), 900)).steer; assert.ok(o > .02 && o < .25, String(o));
});
test('a hop is seen within 100 ms', () => {
  const p = player(), v = 1.66; const o = p.run(q => { const u = q * 1.0 - .3; return { up: u > 0 && u < .34 ? v * u - 4.9 * u * u : 0 }; }, 1000);
  const i = o.findIndex(q => q.jump); assert.ok(i * 33 - 300 < 100, `${i * 33 - 300} ms`); assert.equal(jumps(o), 1);
});
for (const [name, to] of [['a step closer', { scale: .37 }], ['a step back', { scale: .28 }], ['two steps back', { scale: .24 }], ['a slouch', { down: .12 }], ['a wide stance', { down: .2 }], ['a side step', { x: .5 }]]) test('jumps still work after ' + name, () => {
  const p = player(), a = { scale: .32, down: 0, x: 0 }, b = { ...a, ...to }, go = f => Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * f * f * (3 - 2 * f)]));
  assert.ok(jumps(p.run(k => go(k), 700)) <= (to.scale > .32 ? 1 : 0), 'walking is not jumping'); p.run(() => go(1), 1200);
  for (let i = 0; i < 5; i++) assert.equal(jumps(p.run(k => { const u = k * 1.5 - .4; return { ...go(1), up: u > 0 && u < .34 ? 1.66 * u - 4.9 * u * u : 0 }; }, 1500)), 1, 'jump ' + (i + 1));
  const o = last(p.run(() => go(1), 3000)); assert.ok(o.tuck < .65 && (to.x || Math.abs(o.steer) < .3), `neutral again: tuck ${o.tuck.toFixed(2)} steer ${o.steer.toFixed(2)}`);
});
test('three seconds in a tuck, then standing up: no jump, and the tuck holds', () => {
  const p = player(), o = p.run(k => ({ down: Math.min(1, k * 12) * .38 }), 6000); assert.ok(last(o).tuck > .8); assert.equal(jumps(o), 0); assert.equal(jumps(p.run(k => ({ down: .38 * Math.max(0, 1 - k * 4) }), 1200)), 0);
});
test('standing up from a half crouch is not a jump', () => { const p = player(); p.run(k => ({ down: Math.min(1, k * 5) * .16 }), 2000); assert.equal(jumps(p.run(k => ({ down: .16 * Math.max(0, 1 - k * 3) }), 1200)), 0); });
test('looking up is not a jump', () => { assert.equal(jumps(player().run(k => ({ nod: ease(k, .08) }), 800)), 0); });
test('lost player is reported', () => {
  const p = player(); p.run(() => ({}), 100); const t = p.m.t;
  assert.ok(p.m.update(null, t + 900, 1).lost >= 900);
});
test('fitTune stays in safe limits', () => {
  for (const pk of [{}, { left: .9, right: .2, tuck: 3, jump: 2 }]) {
    const t = fitTune(pk); assert.ok(t.steer >= .7 && t.steer <= 2 && t.jump <= .26 && t.tuck <= 1.1);
  }
});
