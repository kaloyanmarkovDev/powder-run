import test from 'node:test';
import assert from 'node:assert/strict';
import { Course, LEVELS } from '../js/course.js';

test('every row of trees, rocks or snowmen leaves a way through', () => {
  for (let seed = 1; seed < 40; seed++) {
    const c = new Course(null, seed), hard = c.fill(6000).filter(o => /tree|rock|snowman/.test(o.t));
    for (const o of hard) {
      const row = hard.filter(q => Math.abs(q.s - o.s) < 3), x0 = c.cx(o.s), w = c.hw(o.s);
      const xs = [-w - 1, ...row.map(q => q.x - x0).sort((a, b) => a - b), w + 1];
      const gap = Math.max(...xs.slice(1).map((x, i) => x - xs[i]));
      assert.ok(gap > 2.8, `seed ${seed} at ${o.s | 0} m has a gap of only ${gap.toFixed(1)} m`);
    }
  }
});
test('it gets faster, narrower and busier', () => {
  const c = new Course(null, 3);
  assert.ok(c.cruise(5000) > c.cruise(500) && c.hw(5000) < c.hw(100));
  const items = c.fill(5000).filter(o => o.t !== 'coin');
  assert.ok(items.filter(o => o.s > 4000).length > items.filter(o => o.s < 1000).length);
});
test('levels end before the finish line and all have gates or coins', () => {
  for (const l of LEVELS) { const o = new Course(l, 11).fill(9999); assert.ok(o.length > 10 && o.every(q => q.s < l.len + 60)); assert.ok(o.some(q => /gate|coin/.test(q.t))); }
});
test('bridges: safe in the middle, nothing beside them, a gap you can jump, and clear snow before them', () => {
  for (let seed = 1; seed < 30; seed++) {
    const c = new Course(null, seed), seen = new Set(), items = []; let last = -1e9;
    for (let to = 300; to < 6000; to += 60) {
      items.push(...c.fill(to));
      for (const X of c.xs) if (!seen.has(X.i)) {
        seen.add(X.i); assert.ok(X.s0 - last > 200); last = X.s1; const m = (X.s0 + X.s1) / 2;
        assert.equal(c.solid(c.bx(X, X.s0 + 2), X.s0 + 2), 1); assert.equal(c.solid(c.bx(X, m) + X.w + .5, m), -1); assert.equal(c.solid(0, X.s0 - 1), 1);
        const v = c.cruise(X.s0); if (X.g0) { assert.equal(c.solid(c.bx(X, (X.g0 + X.g1) / 2), (X.g0 + X.g1) / 2), 0); assert.ok((X.g1 - X.g0) / v < .5, 'gap fits in a normal jump'); assert.ok(X.g0 - X.s0 > 3); }
        if (X.kind === 'river') assert.ok(Math.abs(X.off - X.kick) > X.w + 2.4, 'bridge and ramp do not touch');
      }
    }
    assert.ok(seen.size > 8);
    for (const o of items) if (/tree|rock|snowman|log|deer|ball|gate/.test(o.t)) assert.ok(!c.xs.some(X => o.s > X.s0 - 26 && o.s < X.s1 + 6), `${o.t} too close to a crossing`);
    for (let i = 1; i < items.length; i++) assert.ok(items[i].s > items[i - 1].s - 12, 'items come in order');
  }
});
test('levels have their crossings well before the finish', () => { for (const l of LEVELS) for (const [s] of l.cross || []) assert.ok(s < l.len - 110 && s > 250, l.name); });
