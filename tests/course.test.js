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
