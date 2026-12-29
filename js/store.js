/* Progress, kept in this browser only */
const KEY = 'powder-run-v1';
const fresh = () => ({ best: 0, bestScore: 0, metres: 0, jumps: 0, gates: 0, tricks: 0, air: 0, runs: [], stars: {}, tune: null, set: { input: 'camera', sound: true, assist: true, steer: 1 } });
export const store = fresh();
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.assign(store, s, { set: { ...store.set, ...s.set } }); } catch { }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { } };
export function logRun(r) {
  store.metres += r.d; store.jumps += r.jumps; store.gates += r.gates; store.tricks += r.tricks || 0; store.air = Math.max(store.air, r.air || 0);
  let isBest = false;
  if (r.level) store.stars[r.level] = Math.max(store.stars[r.level] || 0, r.stars);
  else {
    isBest = r.d > store.best; store.best = Math.max(store.best, r.d); store.bestScore = Math.max(store.bestScore, r.score);
    store.runs.push({ d: r.d, s: r.score, w: Date.now() }); store.runs = store.runs.slice(-60);
  }
  save(); return isBest;
}
export function clearProgress() { const { set, tune } = store; Object.assign(store, fresh(), { set, tune }); save(); }
