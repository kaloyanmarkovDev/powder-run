/* All sound is made in the browser: wind, ski carving and small effects */
let ac, wind, carve, out, on = true;
function noise(freq, q) {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
  s.connect(f).connect(g).connect(out); s.start(); return { f, g, buf: b };
}
export function wake() {
  try {
    if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination); wind = noise(400, .6); carve = noise(2600, .8); }
    if (ac.state === 'suspended') ac.resume();
  } catch { }
}
export function mute(m) { on = !m; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); }
export function ride(speed, turn, air) {
  if (!ac) return; const t = ac.currentTime;
  wind.g.gain.setTargetAtTime(Math.min(.3, speed / 130), t, .15); wind.f.frequency.setTargetAtTime(250 + speed * 22, t, .15);
  carve.g.gain.setTargetAtTime(air ? 0 : Math.min(.14, Math.abs(turn) * speed / 170), t, .06);
}
function tone(f, at, len, type = 'triangle', vol = .2, to) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function burst(f, len, vol, to) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = wind.buf; s.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); }
const FX = {
  coin: n => tone(880 * 2 ** (Math.min(n, 12) / 12), 0, .16),
  gate: () => { tone(660, 0, .1); tone(990, .07, .2); },
  jump: () => tone(240, 0, .28, 'sine', .25, 620),
  land: () => tone(110, 0, .18, 'sine', .4, 50),
  trick: () => [784, 988, 1175].forEach((f, i) => tone(f, i * .06, .2)),
  splash: () => { burst(900, .7, .5, 300); burst(3200, .35, .3, 900); }, smash: () => { burst(1400, .3, .5, 300); tone(120, 0, .2, 'sine', .4, 50); }, fall: () => tone(620, 0, .9, 'sine', .14, 120), wood: () => burst(320, .1, .3), rumble: () => burst(90, 1.1, .8, 60), snort: () => { burst(700, .18, .3, 400); }, power: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, i * .055, .3, 'triangle', .18)), end: () => tone(660, 0, .25, 'triangle', .12, 330), up: () => { tone(740, 0, .12); tone(1110, .06, .2); }, near: () => burst(2400, .22, .22, 700),
  crash: () => { tone(160, 0, .4, 'sawtooth', .25, 40); tone(90, .05, .4, 'square', .15, 30); },
  tick: () => tone(520, 0, .12), go: () => tone(1040, 0, .4),
  stage: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .28)),
  over: () => [523, 440, 349].forEach((f, i) => tone(f, i * .16, .35)),
};
export function fx(name, a) { if (ac && on) try { FX[name](a); } catch { } }
