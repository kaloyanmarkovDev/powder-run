import { World } from './world.js';
import { Course, LEVELS, STAGES, STAGE_LEN } from './course.js';
import { Moves, fitTune } from './moves.js';
import { Tracker } from './tracker.js';
import { store, save, logRun, clearProgress } from './store.js';
import * as snd from './sound.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = n => Math.round(n).toLocaleString('en');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const STAR = '<svg viewBox="0 0 24 24" class="$"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" class="$"><path d="M12 21S2.5 14.6 2.5 8.4A5.2 5.2 0 0 1 12 5.6a5.2 5.2 0 0 1 9.5 2.8C21.500 14.600 12 21 12 21z"/></svg>';
const stars = n => `<div class="st" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => STAR.replace('$', i < n ? 'y' : '')).join('')}</div>`;

const world = new World($('gl')), cam = new Tracker(), moves = new Moves(store.tune);
/* a check made with the older, sharper steering still counts, but softer */
if (store.tune && !store.tune.v) { store.tune.steer = clamp(store.tune.steer * .8, .7, 2); store.tune.v = 2; moves.tune = store.tune; save(); }
const SENSE = [['Soft', .75], ['Normal', 1], ['Sharp', 1.35]]; moves.sense = SENSE[store.set.steer]?.[1] ?? 1;
let state = 'menu', G = null, inp = { steer: 0, tuck: 0, brake: 0, up: false, arms: null, lost: 0 }, jumpQ = -9, time = 0, upFor = 0;
if (store.set.gfx) { world.ratio = Math.min(world.ratio, store.set.gfx[0]); world.sun.castShadow = store.set.gfx[1]; world.size(); }
const useCam = () => store.set.input === 'camera';
const rider = o => ({ s: 0, x: 0, h: 0, vh: 0, v: 0, head: 0, lean: 0, tuck: 0, brake: 0, up: false, arms: null, fall: 0, safe: 0, shake: 0, off: false, ...o });

/* ===================== input ===================== */
const keys = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyE: 'e' };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (state === 'play') pause(); else if (state === 'levels' || state === 'prog') home(); return; }
  if (state !== 'play' && state !== 'count') return;
  if (e.code === 'Space') { if (!e.repeat) jumpQ = time; e.preventDefault(); } else if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); }
});
addEventListener('keyup', e => keys.delete(KEY[e.code]));
addEventListener('blur', () => keys.clear());
function readKeys(dt) {
  const k = 1 - Math.exp(-dt * 9), to = (n, v) => inp[n] += (v - inp[n]) * k;
  to('steer', (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)); to('tuck', keys.has('u') ? 1 : 0); to('brake', keys.has('d') ? 1 : 0); inp.up = keys.has('e'); inp.arms = null; inp.lost = 0;
}
cam.onpose = (lm, t, A) => {
  if (state === 'setup') return void setupPose(lm, t, A);
  if (state === 'menu' || !moves.base) return;
  const o = moves.update(lm, t, A); if (o.jump) jumpQ = time;
  inp = { ...inp, ...o };
};

/* ===================== screens ===================== */
function show(id) { for (const s of ['menu', 'levels', 'prog', 'setup', 'card']) $(s).hidden = s !== id; }
function home() {
  state = 'menu'; show('menu'); $('hud').hidden = $('bPause').hidden = $('cam').hidden = true; $('white').style.opacity = 0; cam.stop(); chk = null;
  const st = Object.values(store.stars).reduce((a, b) => a + b, 0);
  $('mBest').textContent = store.best ? `Best ${num(store.best)} m` : ''; $('mStars').textContent = `${st} of ${LEVELS.length * 3} stars`; $('mKm').textContent = store.metres ? `${(store.metres / 1000).toFixed(1)} km` : '';
  $('iCam').setAttribute('aria-pressed', useCam()); $('iKey').setAttribute('aria-pressed', !useCam()); $('bSound').textContent = store.set.sound ? 'Sound on' : 'Sound off'; $('bCheck').hidden = !useCam(); steerLabel();
  $('moves').innerHTML = (useCam() ? [['Lean', 'turn'], ['Crouch', 'go faster'], ['Arms wide', 'slow down'], ['Jump', 'clear logs'], ['Arms up in the air', 'trick points']] : [['← →', 'turn'], ['↑', 'go faster'], ['↓', 'slow down'], ['Space', 'jump'], ['E in the air', 'trick points']]).map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('');
  G = null; demo = rider({ v: 9, view: 'menu' }); demoC = new Course(LEVELS[0], 4); demoC.level = { ...LEVELS[0], len: 1e9, mix: 'coin' }; demoC.next = 1e9; world.load(demoC);
}
let demo, demoC;
const TINT = ['#1f6fc4', '#c2521f', '#7c1f3d', '#566f83', '#16244f'];
function levels() {
  state = 'levels'; show('levels');
  $('lvGrid').innerHTML = LEVELS.map((l, i) => { const open = i === 0 || store.stars[i]; return `<button data-l="${i + 1}" ${open ? '' : 'disabled'} style="--c:${TINT[l.theme]}">${i + 1}. ${l.name}<span>${open ? `${l.tip}. ${l.len} m` : `Finish level ${i} to open`}</span>${stars(store.stars[i + 1] || 0)}</button>`; }).join('');
}
$('lvGrid').onclick = e => { const b = e.target.closest('[data-l]'); if (b) begin(+b.dataset.l); };
function progress() {
  state = 'prog'; show('prog'); $('bClearYes').hidden = true;
  const st = Object.values(store.stars).reduce((a, b) => a + b, 0);
  $('nums').innerHTML = [[`${num(store.best)} m`, 'longest endless run'], [num(store.bestScore), 'best score'], [`${(store.metres / 1000).toFixed(1)} km`, 'skied in total'], [num(store.jumps), 'jumps'], [num(store.gates), 'gates'], [st, `of ${LEVELS.length * 3} stars`]].map(([a, b]) => `<div><span class="n">${a}</span>${b}</div>`).join('');
  const r = store.runs.slice(-12), m = Math.max(1, ...r.map(q => q.d));
  $('chart').hidden = !r.length; $('chT').textContent = r.length ? 'Your last endless runs, in metres' : 'No endless runs yet';
  $('chart').innerHTML = r.map(q => `<div class="${q.d === store.best ? 'top' : ''}" style="height:${Math.max(2, q.d / m * 100)}%"><span>${num(q.d)}</span></div>`).join('');
  const half = Math.floor(r.length / 2), av = a => a.reduce((s, q) => s + q.d, 0) / a.length;
  $('chN').textContent = r.length > 5 ? (av(r.slice(half)) > av(r.slice(0, half)) * 1.05 ? 'You are getting further than before.' : 'Your best run is in red.') : r.length ? 'Oldest on the left. Your best run is in red.' : 'Ski the endless mountain and your runs show up here.';
}
$('bClear').onclick = () => $('bClearYes').hidden = !$('bClearYes').hidden; $('bClearYes').onclick = () => { clearProgress(); progress(); };
$('bEndless').onclick = () => begin(0); $('bLevels').onclick = levels; $('bProg').onclick = progress; for (const b of document.querySelectorAll('[data-home]')) b.onclick = home;
$('iCam').onclick = () => { store.set.input = 'camera'; save(); home(); }; $('iKey').onclick = () => { store.set.input = 'keys'; save(); home(); };
$('bSound').onclick = () => { store.set.sound = !store.set.sound; snd.mute(!store.set.sound); save(); $('bSound').textContent = store.set.sound ? 'Sound on' : 'Sound off'; }; snd.mute(!store.set.sound);
$('bSteer').onclick = () => { store.set.steer = (store.set.steer + 1) % 3; moves.sense = SENSE[store.set.steer][1]; save(); steerLabel(); }; function steerLabel() { $('bSteer').textContent = 'Steering: ' + SENSE[store.set.steer][0].toLowerCase(); $('bSteer').hidden = !useCam(); }
$('bPause').onclick = () => pause(); $('bCheck').onclick = () => begin(-1);

function card(title, body, go, onGo, alt, onAlt, hint = '') {
  show('card'); $('cT').textContent = title; $('cBody').innerHTML = body; $('cGo').textContent = go; $('cGo').onclick = onGo; $('cAlt').textContent = alt; $('cAlt').onclick = onAlt; $('cHint').textContent = hint; $('cGo').focus(); upFor = -.8;
}
const HANDS = 'Or hold both hands above your head.';

/* ===================== camera set-up and move check ===================== */
let want = 0, chk = null;
function say(t, s, p = 0) { if ($('suT').textContent !== t) $('suT').textContent = t; if ($('suS').textContent !== s) $('suS').textContent = s; $('suP').firstChild.style.width = p * 100 + '%'; }
function buttons(list) { $('suB').replaceChildren(...list.map(([t, f]) => Object.assign(document.createElement('button'), { textContent: t, onclick: f }))); }
/* level: 0 endless, 1..12 a level, -1 the move check */
async function begin(level) {
  snd.wake(); want = level; chk = null;
  if (!useCam() && level >= 0) return start(level);
  state = 'setup'; show('setup'); $('hud').hidden = $('bPause').hidden = true; $('cam').hidden = false; $('cam').className = 'large'; moves.reset();
  buttons([['Back', home]]); say('Starting the camera', 'The video stays on this computer.');
  await cam.start(); if (state !== 'setup') cam.stop();
}
function setupTick() {
  if (cam.err) { say('Camera trouble', cam.err); if ($('suB').childElementCount < 3) buttons([['Try again', () => begin(want)], ['Play with keyboard', () => { store.set.input = 'keys'; save(); want >= 0 ? start(want) : home(); }], ['Back', home]]); }
  else if (cam.on && !cam.ready) say('Loading body tracking', 'This takes a few seconds the first time.');
}
function setupPose(lm, t, A) {
  if (cam.err) return;
  if (chk) return checkPose(lm, t, A);
  const c = moves.calibrate(lm, t, A);
  if (!c.seen) say('Step into the picture', 'Stand 2 to 3 metres back, so the camera sees your head, arms and hips.');
  else if (c.near) say('Take a step back', 'I need to see your arms when you spread them.');
  else if (c.far) say('Come a bit closer', 'You are very small in the picture.');
  else if (!c.hips) say('Stand still', 'It works best when I can see your hips too. Tilt the camera down or step back.', c.p);
  else say('Stand still', 'Arms relaxed, looking at the screen.', c.p);
  if (moves.base) { snd.fx('go'); if (want === -1) startCheck(t); else start(want); }
}
const CHECK = [
  ['Lean to your left', 'Hold it, like turning on skis.', o => -moves.raw.steer, .16, 'left'], ['Lean to your right', 'Hold it.', o => moves.raw.steer, .16, 'right'],
  ['Crouch down', 'Bend your knees and hold it.', o => moves.raw.drop, .28, 'tuck'], ['Arms out wide', 'Like a plane.', o => o.brake, .6, 'brake'],
  ['Jump!', 'Two or three small jumps on the spot.', o => o.jump ? moves.raw.rise : 0, .08, 'jump'], ['Both hands up', 'High above your head.', o => o.up ? 1 : 0, .5, 'up'],
];
const KEEP = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
function startCheck(t) { chk = { i: 0, t0: t, pk: {}, hold: {}, log: [], base: { ...moves.base }, rise: 0 }; buttons([['Stop', home]]); }
function checkPose(lm, t, A) {
  if (chk.done) return;
  const [title, tip, f, min, k] = CHECK[chk.i], el = (t - chk.t0) / 1000, o = moves.update(lm, t, A), len = 4.5;
  if (lm) chk.log.push([Math.round(t - (chk.first ??= t)), chk.i, ...KEEP.flatMap(i => [+lm[i][0].toFixed(4), +lm[i][1].toFixed(4), +(lm[i][2] ?? 1).toFixed(2)])]);
  if (el > .8 && moves.raw && !o.lost) { const v = f(o); if (k === 'jump') { if (v || chk.air) { chk.air = moves.raw.rise > .05; chk.pk.jump = Math.max(chk.pk.jump || 0, moves.raw.rise); } } else { const h = (chk.hold[k] ||= []); h.push(v); h.sort((a, b) => b - a); chk.pk[k] = h[Math.min(h.length - 1, 8)]; } }
  const good = (chk.pk[k] || 0) >= min; say(title, good ? 'Got it.' : tip, clamp(el / len, 0, 1)); if (good && !chk.told) { chk.told = 1; snd.fx('trick'); }
  if (el > len) { chk.i++; chk.t0 = t; chk.told = 0; if (chk.i === CHECK.length) endCheck(A); }
}
function endCheck(A) {
  chk.done = true; const ok = CHECK.map(c => (chk.pk[c[4]] || 0) >= c[3]), n = ok.filter(Boolean).length, bad = CHECK.filter((_, i) => !ok[i]).map(c => c[0].replace('!', '').toLowerCase());
  store.tune = fitTune(chk.pk); save(); moves.tune = store.tune;
  say(`${n} of 6 moves recognised`, (bad.length ? `Not seen clearly: ${bad.join(', ')}. More light and a bit more distance help. ` : '') + 'The game now fits how far you lean, crouch and jump.', 1);
  const file = new Blob([JSON.stringify({ v: 1, aspect: A, keep: KEEP, steps: CHECK.map(c => c[4]), peaks: chk.pk, tune: store.tune, base: chk.base, frames: chk.log })], { type: 'application/json' });
  buttons([['Ski now', () => begin(0)], ['Try again', () => begin(-1)], ['Save moves file', async () => { const d = await window.claude?.use?.('downloads'); if (d) return void d.save({ filename: 'my-moves.json', data: file }).catch(() => { }); const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'my-moves.json' }); a.click(); }], ['Back', home]]);
}

/* ===================== a run ===================== */
function start(level) {
  const L = level ? LEVELS[level - 1] : null;
  G = { level, L, p: rider(), hearts: 3, score: 0, coins: 0, coinsAll: 0, gates: 0, gatesAll: 0, combo: 0, crashes: 0, jumps: 0, stage: 0, clean: true, gap: 110, course: new Course(L, L ? level * 31 : (Math.random() * 1e6) | 0), trick: 0, ramp: null, pump: false };
  world.load(G.course); show(null); $('hud').hidden = $('bPause').hidden = false; $('cam').hidden = !useCam(); $('cam').className = ''; $('hBar').hidden = false; $('hAv').hidden = true; hud(true);
  countdown(L ? L.tip : 'How far can you go?');
}
function countdown(sub) { state = 'count'; G.count = 3.2; G.sub = sub; G.last = 9; show(null); $('bPause').hidden = false; }
function big(t, s = '', ms = 1500) { const b = $('big'); b.textContent = t; if (s) { const e = document.createElement('small'); e.textContent = s; b.append(e); } b.classList.add('on'); clearTimeout(big.t); if (ms) big.t = setTimeout(() => b.classList.remove('on'), ms); }
function pop(t, c = '') { const b = document.createElement('b'); b.textContent = t; b.style.color = c; $('pops').append(b); setTimeout(() => b.remove(), 900); }
function pause(lost) {
  if (state !== 'play' && state !== 'count') return; state = 'pause'; G.lost = !!lost; keys.clear(); snd.ride(0, 0, true); $('big').classList.remove('on'); $('bPause').hidden = true;
  card(lost ? 'Where did you go?' : 'Paused', lost ? 'Step back into the picture and we carry on.' : `${num(G.p.s)} metres so far.`, 'Carry on', () => countdown('Here we go again'), 'Stop the run', home, useCam() && !lost ? HANDS : ''); G.back = 0;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const mult = () => Math.min(5, 1 + Math.floor(G.combo / 6));
function crash(why) {
  const p = G.p; if (p.safe > 0 || G.dead) return; G.hearts--; G.crashes++; G.combo = 0; p.fall = 1.3; p.safe = 2.2; G.clean = false; p.v *= .3; p.h = 0; p.vh = 0; p.shake = 1; G.ramp = null; snd.fx('crash');
  world.puff(p.x, G.course.y(p.x, p.s) + .5, -p.s, 0, 3, -3, 40, 2.4); if (G.hearts <= 0) { G.hearts = 0; G.dead = 1.3; big('Out of hearts', why, 0); } else { pop(why); if (G.hearts === 1) big('Last heart!', '', 1600); }
}
function step(dt) {
  const p = G.p, c = G.course, down = p.fall > 0, i = down ? { steer: 0, tuck: 0, brake: 0, up: false, arms: null } : inp;
  p.fall = Math.max(0, p.fall - dt); p.safe = Math.max(0, p.safe - dt); p.shake = Math.max(0, p.shake - dt * 2.5);
  const air = p.h > .02 && !G.ramp, d = c.diff(p.s), hw = c.hw(p.s), rel = p.x - c.cx(p.s); p.off = Math.abs(rel) > hw && !air;
  p.lean = i.steer; p.tuck = i.tuck; p.brake = i.brake; p.up = i.up; p.arms = i.arms;
  const goal = c.cruise(p.s) * (1 + .5 * p.tuck) * (1 - .62 * p.brake) * (p.off ? .6 : 1) * (down ? .25 : 1);
  p.v += (goal - p.v) * (1 - Math.exp(-dt * (p.brake > .3 || p.off ? 2 : .75)));
  /* standing straight follows the piste, a little less so as it gets harder */
  const dir = Math.atan((c.cx(p.s + 6) - c.cx(p.s - 2)) / 8) * (.9 - .35 * d); let aim = dir + i.steer * .5;
  if (Math.abs(rel) > hw + 7) aim = dir - Math.sign(rel) * .5;
  p.head += (aim - p.head) * (1 - Math.exp(-dt * (air ? 1.5 : 4.8)));
  const s0 = p.s; p.x += Math.sin(p.head) * p.v * dt; p.s += Math.cos(p.head) * p.v * dt;

  world.stream(p.s);

  /* jumping */
  const asked = time - jumpQ < .35 && !down;
  if (G.ramp) {
    const o = G.ramp, u = (p.s - o.s + 2.2) / 4.4; if (asked) { G.pump = true; jumpQ = -9; }
    if (u >= 1 || Math.abs(p.x - o.x) > 2.2) { p.vh = u >= 1 ? 4.6 + p.v * .1 + (G.pump ? 2.6 : 0) : 0; G.ramp = null; if (u >= 1) { G.jumps++; snd.fx('jump'); if (G.pump) { pop('Big air!', '#ffb800'); G.score += 50 * mult(); } } } else p.h = Math.max(0, u * 1.13);
  } else {
    if (asked && p.h <= .02) { p.vh = 5.7; p.h = .03; jumpQ = -9; G.jumps++; snd.fx('jump'); }
    if (p.h > 0 || p.vh > 0) {
      p.vh -= 13 * dt; p.h += p.vh * dt; if (p.up && p.h > .3) G.trick += dt;
      if (G.trick > .12 && !G.tricked) { G.tricked = true; G.score += 150 * mult(); pop('Star jump! +' + 150 * mult(), '#ffb800'); snd.fx('trick'); }
      if (p.h <= 0) { p.h = 0; p.vh = 0; G.trick = 0; G.tricked = false; snd.fx('land'); p.shake = .35; world.puff(p.x, c.y(p.x, p.s) + .1, -p.s, 0, 1.5, -p.v * .4, 16, 1.6); }
    }
  }
  /* what did we pass? */
  for (const o of world.items) {
    /* call the jump early enough to react */
    if (o.t === 'log' && !o.told && o.s - p.s < p.v * 1.05 && o.s > p.s) { o.told = 1; pop('Jump!', '#ffb800'); snd.fx('tick'); }
    if (o.s > p.s + 3) { if (o.s > p.s + 45) break; continue; } if (o.done) continue;
    const dx = Math.abs(p.x - o.x), hit = o.s <= p.s + .4;
    if (o.t === 'ramp') { if (!G.ramp && p.s > o.s - 2.2 && p.s < o.s && dx < 2 && p.h < .5) { G.ramp = o; G.pump = false; o.done = 1; } else if (p.s > o.s) o.done = 1; continue; }
    if (!hit) continue; o.done = 1;
    if (o.t === 'coin') { G.coinsAll++; if (dx < 1.35 && Math.abs(p.h - (o.h || 0)) < 1.5) { G.coins++; G.combo++; G.score += 10 * mult(); snd.fx('coin', G.combo % 13); world.hide(o); } }
    else if (o.t === 'gate') { G.gatesAll++; if (dx < o.w + .3) { G.gates++; G.combo += 2; G.score += 50 * mult(); pop('+' + 50 * mult(), '#fff6e6'); snd.fx('gate'); } else { G.combo = 0; pop('Missed gate'); } }
    else if (o.t === 'log') { if (p.h < .3 && dx < o.w && !(p.vh > 0)) G.late = .3; else { G.score += 30 * mult(); G.combo++; } }
    else if (dx < (o.t === 'rock' ? 1.05 : .8) * (o.z || 1) + .25 && p.h < (o.t === 'rock' ? .9 : 2)) crash(o.t === 'snowman' ? 'Sorry, snowman!' : 'Ouch!');
  }
  for (const o of world.scen) if (!o.done && o.s <= p.s + .4) { o.done = 1; if (o.s > s0 - 1 && Math.abs(p.x - o.x) < .75 * o.z) crash('Stay on the piste!'); }
  /* the camera needs a moment to see a jump, so one that comes just too late still clears the log */
  if (G.late > 0) { if (p.h > 0 || p.vh > 0 || p.safe > 0) { G.late = 0; if (!p.safe) { p.shake = .4; pop('Just made it!', '#ffb800'); G.score += 30 * mult(); G.combo++; } } else if ((G.late -= dt) <= 0) crash('Jump over logs!'); }
  G.score += (p.s - s0);

  if (!G.L) {
    const st = c.stage(p.s); if (st !== G.stage && !G.dead) {
      /* a heart comes back only for a whole stage without a crash */
      const heart = G.clean && G.hearts < 3; if (heart) G.hearts++; G.stage = st; G.clean = true;
      big('Stage ' + (st + 1), st === 2 ? 'Stay ahead of the avalanche!' : heart ? 'No crashes: one heart back!' : STAGES[st % 5], 2400); snd.fx('stage');
    }
    if (p.s > 1000 && !G.dead) { G.gap = Math.min(130, G.gap + (p.v - c.cruise(p.s) * (.88 + .08 * d)) * dt); if (G.gap <= 0) { G.gap = 75; p.safe = 0; crash('The avalanche got you!'); } }
  } else if (p.s >= G.L.len) return finish();
  if (G.dead) { G.dead -= dt; if (G.dead <= 0) finish(); }
  snd.ride(p.v, p.lean, p.h > .05);
}
function finish() {
  const p = G.p, won = G.L && p.s >= G.L.len; state = 'over'; $('big').classList.remove('on'); snd.ride(0, 0, true); snd.fx(won ? 'stage' : 'over'); $('bPause').hidden = true; $('white').style.opacity = 0;
  const all = G.gatesAll * 5 + G.coinsAll, got = all ? (G.gates * 5 + G.coins) / all : 1, st = won ? 1 + (got >= .45) + (got >= .7 && G.crashes < 2) : 0;
  const best = logRun({ d: Math.floor(p.s), score: Math.round(G.score), jumps: G.jumps, gates: G.gates, level: won ? G.level : 0, stars: st, ...(G.L && !won ? { level: G.level, stars: 0 } : {}) }), hint = useCam() ? HANDS : '';
  if (won) card(['', 'Made it!', 'Nice run!', 'Perfect line!'][st], `${stars(st)}<p>You got ${Math.round(got * 100)}% of the gates and gold${G.crashes ? `, with ${G.crashes} ${G.crashes === 1 ? 'crash' : 'crashes'}` : ' without a crash'}. ${st < 3 ? (got < .45 ? 'Get 45% for two stars.' : 'For three stars: 70% and at most one crash.') : ''}</p>`,
    G.level < LEVELS.length ? 'Next level' : 'Ski it again', () => begin(Math.min(LEVELS.length, G.level + 1)), 'All levels', () => { home(); levels(); }, hint);
  else if (G.L) card('So close', `<p>You got ${Math.round(p.s / G.L.len * 100)}% of the way down ${G.L.name}.</p>`, 'Try again', () => begin(G.level), 'Home', home, hint);
  else card(best ? 'New record!' : 'Good run', `<span class="n">${num(Math.floor(p.s))} m</span><p>${num(G.score)} points, stage ${G.stage + 1}, ${G.gates} gates, ${G.jumps} jumps.${best ? '' : ` Your best is ${num(store.best)} m.`}</p>`, 'Ski again', () => begin(0), 'Home', home, hint);
}

/* ===================== drawing ===================== */
let hudKey = '';
function hud(force) {
  const p = G.p, m = mult(), k = [Math.floor(p.s), G.hearts, Math.round(G.score), m, Math.round(p.v * 3.6), G.stage, Math.round(G.gap)].join(); if (k === hudKey && !force) return; hudKey = k;
  $('hDist').firstElementChild.textContent = num(Math.floor(p.s)) + ' m'; $('hStage').textContent = G.L ? `${G.level}. ${G.L.name}` : `Stage ${G.stage + 1}: ${STAGES[G.stage % 5]}`; $('hBar').firstElementChild.style.width = clamp(G.L ? p.s / G.L.len : p.s % STAGE_LEN / STAGE_LEN, 0, 1) * 100 + '%';
  if ($('hearts').dataset.n !== '' + G.hearts) { $('hearts').dataset.n = G.hearts; $('hearts').innerHTML = [0, 1, 2].map(i => HEART.replace('$', i < G.hearts ? '' : 'x')).join(''); }
  $('hScore').textContent = num(G.score); $('hMul').textContent = m > 1 ? '×' + m : ''; $('hSpd').firstElementChild.textContent = Math.round(p.v * 3.6);
  const av = !G.L && p.s > 1000; $('hAv').hidden = !av; if (av) { $('hAv').classList.toggle('hot', G.gap < 40); $('hAv').querySelector('i').style.width = clamp(G.gap / 130, 0, 1) * 100 + '%'; $('white').style.opacity = clamp((45 - G.gap) / 45, 0, .85); }
}
const cx = $('cam').getContext('2d'), BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function drawCam() {
  const v = cam.video, W = 640, H = Math.round(640 / cam.aspect); if ($('cam').height !== H) $('cam').height = H;
  if (!cam.on || v.readyState < 2) { cx.fillStyle = '#16244f'; cx.fillRect(0, 0, W, H); return; }
  cx.save(); cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(v, 0, 0, W, H); cx.restore();
  const l = cam.lm; if (!l) return; cx.lineCap = 'round'; cx.lineWidth = 9; cx.strokeStyle = state === 'setup' && !moves.base ? '#fff6e6' : '#ffb800'; cx.beginPath();
  for (const [a, b] of BONES) if (l[a][2] > .5 && l[b][2] > .5) { cx.moveTo((1 - l[a][0]) * W, l[a][1] * H); cx.lineTo((1 - l[b][0]) * W, l[b][1] * H); } cx.stroke();
  if (state === 'play') { const t = inp.brake > .4 ? 'Slow' : inp.tuck > .4 ? 'Fast' : inp.steer < -.25 ? 'Left' : inp.steer > .25 ? 'Right' : ''; if (t) { cx.font = '800 84px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 12; cx.strokeStyle = '#16244f'; cx.strokeText(t, W / 2, H - 28); cx.fillStyle = '#ffb800'; cx.fillText(t, W / 2, H - 28); } }
}

/* ===================== loop ===================== */
let then = 0, slow = 0, frames = 0;
function tick(dt) {
  time += dt;
  if (!useCam() && state !== 'menu') readKeys(dt);
  if (state === 'setup') setupTick();
  if (state === 'count') { G.count -= dt; const n = Math.ceil(G.count); if (n !== G.last) { G.last = n; if (n > 0 && n < 4) { big(n, G.sub, 0); snd.fx('tick'); } } if (G.count <= 0) { state = 'play'; jumpQ = -9; big('Go!', '', 700); snd.fx('go'); } }
  if (useCam() && cam.on) {
    if ((state === 'play' || state === 'count') && (inp.lost > 900 || cam.err)) pause(true);
    if (state === 'pause' && G.lost) { G.back = inp.lost ? 0 : G.back + dt; if (G.back > .8) countdown('Here we go again'); }
    if ((state === 'pause' && !G.lost) || state === 'over') { upFor = inp.up && !inp.lost ? upFor + dt : Math.min(upFor, 0) + (upFor < 0 ? dt : 0); if (upFor > .9) { upFor = -1; $('cGo').click(); } }
  }
  if (state === 'play') { let left = dt; while (left > 0 && state === 'play') { step(Math.min(left, .02)); left -= .02; } }
  if (G) { hud(); if (state === 'count' || state === 'pause') Object.assign(G.p, { lean: inp.steer, tuck: inp.tuck, up: inp.up, arms: inp.arms, brake: inp.brake }); }
  else if (demo) { demo.s += demo.v * dt; demo.x = demoC.cx(demo.s) + Math.sin(demo.s / 16) * 3; const a = demoC.cx(demo.s + 1) + Math.sin((demo.s + 1) / 16) * 3 - demo.x; demo.head = Math.atan(a); demo.lean = Math.cos(demo.s / 16 + 1.4) * .7; demo.tuck = .3; }
}
function draw(dt) {
  if (state !== 'levels' && state !== 'prog') world.draw(G ? G.p : demo, dt, time, calm);
  if (!$('cam').hidden) drawCam();
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - then) / 1000, dt = clamp(raw, 0, .06); then = now; tick(dt); draw(dt);
  /* keep it smooth on weaker computers: first fewer pixels, then no shadows */
  if (state === 'play' && raw < .5) { slow += raw; if (++frames === 60) { if (slow / 60 > .024 || (useCam() && cam.fps && cam.fps < 17)) { if (world.ratio > .8) { world.ratio = Math.max(.75, world.ratio * .75); world.size(); } else if (world.sun.castShadow) world.sun.castShadow = false; store.set.gfx = [world.ratio, world.sun.castShadow]; save(); } slow = frames = 0; } }
}
addEventListener('resize', () => world.size());
home(); if (!window.__skiManual) requestAnimationFrame(t => { then = t; loop(t); });
window.__ski = { tick, draw, world, cam, moves, begin, start, home, get G() { return G; }, get state() { return state; }, get inp() { return inp; }, set inp(v) { inp = v; }, jump() { jumpQ = time; } };
