/* Trees, rocks, the kicker and everything else that stands on the snow. All made in code, no downloads. */
import * as T from '../vendor/three.module.min.js';
import { hash } from './course.js';
export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), C = h => new T.Color(h);
const sm = t => t * t * (3 - 2 * t), step = (a, b, x) => sm(clamp((x - a) / (b - a), 0, 1));

/* smooth noise from 0 to 1, and layers of it */
export function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z), h = (a, b, c) => hash(X + a, Y + b, Z + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z = 0, n = 4) => { let s = 0, a = .5; while (n-- > 0) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z *= 2.03; a *= .5; } return s; };

export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
export const cyl = (a, b, h, n = 20, m = 1) => new T.CylinderGeometry(a, b, h, n, m), ball = (r, d = 24) => new T.SphereGeometry(r, d, Math.round(d * .7));

/* join parts into one shape. A part's colour is a colour, or a function (position, normal) -> colour */
export function join(parts) {
  const P = [], N = [], K = [], I = [], U = [], v = new T.Vector3(), n = new T.Vector3();
  for (const [geo, color, m] of parts) {
    const g = geo.clone(); if (m) g.applyMatrix4(m); const b = P.length / 3, p = g.attributes.position, q = g.attributes.normal, fixed = typeof color === 'function' ? null : C(color);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); const c = fixed || color(v, n); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); K.push(c.r, c.g, c.b); U.push(g.attributes.uv ? g.attributes.uv.getX(i) : 0, g.attributes.uv ? g.attributes.uv.getY(i) : 0); }
    for (let i = 0; i < (g.index ? g.index.count : p.count); i++) I.push(b + (g.index ? g.index.getX(i) : i));
  }
  const o = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['uv', U, 2]]) o.setAttribute(k, new T.Float32BufferAttribute(a, s)); o.setIndex(I); return o;
}
/* push the surface in and out along its normal */
function rough(geo, f) {
  const p = geo.attributes.position, q = geo.attributes.normal, v = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i); v.addScaledVector(n, f(v)); p.setXYZ(i, v.x, v.y, v.z); }
  /* recompute, then even out the seam where first and last column meet */
  geo.computeVertexNormals(); const at = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(3)).join(); (at.get(k) || at.set(k, []).get(k)).push(i); }
  for (const l of at.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(n.fromBufferAttribute(q, i)); v.normalize(); for (const i of l) q.setXYZ(i, v.x, v.y, v.z); }
  return geo;
}

/* one spruce branch with needles and snow, painted once and used for every tree */
export function branchTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const q = c.getContext('2d'); let k = 0; const r = () => hash(++k, 91);
  q.lineCap = 'round'; const twig = (x, y, a, len, w) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; q.strokeStyle = '#3a2c20'; q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.lineTo(ex, ey); q.stroke();
    for (let t = 0; t < 1; t += 2.1 / len) for (const d of [-1, 1]) { const l = (13 + r() * 9) * (1 - t * .45), b = a + d * (.65 + r() * .4), px = x + (ex - x) * t, py = y + (ey - y) * t, g = r(); q.strokeStyle = `rgb(${34 + g * 40},${62 + g * 50},${36 + g * 24})`; q.lineWidth = 1.7 + r(); q.beginPath(); q.moveTo(px, py); q.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); q.stroke(); }
    return [x, y, ex, ey];
  };
  const T1 = [twig(S / 2, S - 4, -Math.PI / 2, S - 40, 7)];
  for (let i = 0; i < 17; i++) { const t = .03 + i / 18, y = S - 8 - t * (S - 60), len = (1 - t) * 205 + 26; for (const d of [-1, 1]) T1.push(twig(S / 2, y + r() * 8, -Math.PI / 2 + d * (.95 + r() * .2), len * (.85 + r() * .25), 3)); }
  for (const [x, y, ex, ey] of T1) for (let t = .1; t < .97; t += .035) { if (r() < .62) continue; const px = x + (ex - x) * t + (r() - .5) * 9, py = y + (ey - y) * t + (r() - .5) * 9, s = 3 + r() * 7; q.fillStyle = `rgba(${236 + r() * 19 | 0},${242 + r() * 13 | 0},255,${.75 + r() * .25})`; q.beginPath(); q.ellipse(px, py, s * 1.25, s * .8, r() * 3, 0, 7); q.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* a spruce, about 5.4 m tall at scale 1 */
export function treeGeo(seed) {
  const P = [], N = [], K = [], U = [], I = [], r = (a, b = 0) => hash(seed, a, b), H = 5.4;
  const vert = (p, n, k, u, v) => { P.push(...p); const l = Math.hypot(...n); N.push(n[0] / l, n[1] / l, n[2] / l); K.push(k, k, k); U.push(u, v); return P.length / 3 - 1; };
  const rows = 17; for (let w = 0; w < rows; w++) {
    const t = w / (rows - 1), y = mix(.55, H - .42, Math.pow(t, .9)), L = (1 - t) ** .85 * (1.42 + r(w, 5) * .3) + .2, n = Math.round(mix(9, 5, t));
    for (let b = 0; b < n; b++) {
      const a = (b + r(w, b + 20) * .55) / n * Math.PI * 2 + w * 2.4, len = L * (.8 + r(w, b + 40) * .35), wd = len * .43 + .1, ca = Math.cos(a), sa = Math.sin(a), rise = mix(-.12, .55, t), droop = mix(.5, .25, t), roll = (r(w, b + 60) - .5) * .7, y0 = y + (r(w, b + 80) - .5) * .16; let last = null;
      for (let j = 0; j < 4; j++) {
        const u = j / 3, d = u * len, h = y0 + rise * d - droop * u * u * len * .75, c = mix(.34, 1.12, u) * mix(.78, 1.08, t), e = j === 0 ? .55 : 1;
        const q = [-1, 1].map(s => vert([ca * d - sa * s * wd * e, h - Math.abs(s) * .07 * len + s * roll * wd, sa * d + ca * s * wd * e], [ca * .75 - sa * s * .35, .85, sa * .75 + ca * s * .35], c, .5 + s * .5, u)); if (last) I.push(last[0], last[1], q[0], last[1], q[1], q[0]); last = q;
      }
    }
  }
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(I); return g;
}
export const trunkGeo = () => join([[cyl(.02, .15, 5.1, 8), '#4a392c', at(0, 2.4, 0)]]);

const SNOW = C('#ffffff'), snowOn = (base, dark, lo = .35, hi = .6) => (p, n) => { const k = step(lo, hi, n.y + (noise(p.x * 5, p.y * 5, p.z * 5) - .5) * .45), g = fbm(p.x * 3, p.y * 7, p.z * 3); return C(base).lerp(C(dark), clamp(g * 1.5 - .2, 0, 1)).lerp(SNOW, k); };
export const GEO = {
  rock: () => join([[rough(new T.SphereGeometry(1, 48, 34).scale(1.05, .82, .95), p => { const a = fbm(p.x * 1.3 + 4, p.y * 1.3, p.z * 1.3, 3), b = Math.abs(noise(p.x * 3, p.y * 3.6 + 9, p.z * 3) - .5); return (a - .42) * .85 - b * .28; }), snowOn('#77736e', '#3d3b3c'), at(0, .28, 0)]]),
  snowman: () => {
    const s = r => rough(ball(r, 36), p => (fbm(p.x * 4 + r * 9, p.y * 4, p.z * 4, 3) - .44) * .1), w = '#fbfdff', stick = (d) => [[cyl(.014, .028, .95, 7), '#4c3828', at(d * .82, 1.78, .05, 0, 0, -d * 1.05)], [cyl(.008, .014, .3, 5), '#4c3828', at(d * 1.17, 2.07, .05, 0, 0, -d * .35)], [cyl(.008, .012, .26, 5), '#4c3828', at(d * 1.2, 1.93, .05, 0, 0, -d * 1.5)]];
    return join([[s(.74), w, at(0, .58, 0)], [s(.53), w, at(0, 1.5, 0)], [s(.36), w, at(0, 2.16, 0)], [new T.ConeGeometry(.055, .42, 12), '#e8761c', at(.01, 2.15, .52, Math.PI / 2 + .08)], ...[-1, 1].map(d => [ball(.042, 10), '#15161a', at(d * .13, 2.27, .315)]),
      ...[1.36, 1.56, 1.76].map(y => [ball(.045, 10), '#15161a', at(0, y, y === 1.56 ? .53 : .49)]), ...[-2, -1, 0, 1, 2].map(i => [ball(.024, 8), '#15161a', at(i * .062, 2.0 + Math.abs(i) * .02, .335 - Math.abs(i) * .012)]),
      [new T.TorusGeometry(.31, .085, 12, 32), '#b3202a', at(0, 1.92, 0, Math.PI / 2 + .1)], [new T.CapsuleGeometry(.075, .45, 6, 12), '#b3202a', at(.2, 1.68, .42, -.25, 0, .1, 1, 1, .5)], [cyl(.25, .28, .4, 32), '#1b1c22', at(.02, 2.64, -.02, -.06, 0, -.08)], [cyl(.43, .43, .035, 32), '#1b1c22', at(0, 2.45, 0, -.06, 0, -.08)], [cyl(.284, .288, .07, 32), '#b3202a', at(.005, 2.5, 0, -.06, 0, -.08)], ...stick(-1), ...stick(1)]);
  },
  log: () => {
    const bark = rough(cyl(.33, .35, 3.1, 40, 14), p => { const a = Math.atan2(p.z, p.x); return (Math.abs(noise(a * 7 + 30, p.y * 1.3) - .5) * -.11 + noise(a * 2 + 9, p.y * .8) * .06) * (Math.abs(p.y) < 1.53 ? 1 : 0); }), ring = p => C('#d9b183').lerp(C('#94663c'), .5 + .5 * Math.sin(Math.hypot(p.y - .33, p.z) * 95 + noise(p.y * 6, p.z * 6) * 4));
    const cap = rough(new T.CapsuleGeometry(.27, 2.5, 10, 28, 24), p => (fbm(p.x * 5, p.y * 2.2, p.z * 5, 3) - .42) * .2);
    return join([[bark, p => { const a = Math.atan2(p.z, p.y - .33); return C('#6b4c36').lerp(C('#2e2018'), clamp(Math.abs(noise(a * 7, p.x * 1.6) - .5) * 2.6 + fbm(p.x * 6, a * 5) * .4, 0, 1)); }, at(0, .33, 0, 0, 0, Math.PI / 2)], [new T.CircleGeometry(.33, 40), ring, at(1.556, .33, 0, 0, Math.PI / 2)], [new T.CircleGeometry(.33, 40), ring, at(-1.556, .33, 0, 0, -Math.PI / 2)], [cap, '#ffffff', at(0, .6, 0, 0, 0, Math.PI / 2, .5, 1.06, 1)]]);
  },
  flagR: () => gate('#c81f2b'), flagB: () => gate('#1b49b8'),
  coin: () => join([0, 1, 2].flatMap(i => { const a = i * Math.PI / 3, m = (x, y, r) => at(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0, 0, 0, a + r); return [[new T.CapsuleGeometry(.05, .92, 6, 12), '#ffb52e', m(0, 0, 0)], ...[-1, 1].flatMap(e => [-1, 1].map(s => [new T.CapsuleGeometry(.036, .19, 4, 10), '#ffc552', m(s * .085, e * .35, -s * e * .85)]))]; }).concat([[ball(.115, 18), '#ffd77e', at(0, 0, 0, 0, 0, 0, 1, 1, .7)]])),
  /* a shaped snow kicker with blue paint, the way ski parks mark them */
  ramp: () => {
    const g = new T.PlaneGeometry(1, 1, 40, 44), p = g.attributes.position, blue = C('#1f62c9'), K = new Map();
    for (let i = 0; i < p.count; i++) { const u = p.getY(i) + .5, x = p.getX(i) * 5.6, t = clamp(u / .86, 0, 1), top = t * 1.2 * (u > .86 ? 1 - step(.87, 1, u) : 1), e = 1 - step(1.85, 2.75, Math.abs(x)); p.setXYZ(i, x, top * e + (e > 0 ? (fbm(x * 2, u * 6, 3, 3) - .45) * .09 * e : 0) - .06 * (1 - e), 2.2 - t * 4.4 - (u > .86 ? (u - .86) * 5 : 0)); K.set(i, [u, x]); }
    g.computeVertexNormals(); let i = 0; return join([[g, () => { const [u, x] = K.get(i++), k = Math.max(step(.1, .02, Math.abs(Math.abs(x) - 1.7)) * (u < .86 ? 1 : 0), step(.035, .012, Math.abs(u - .82)), ...[.3, .56].map(y => step(.03, .012, Math.abs(u - y)) * (Math.abs(x) < 1.7 ? 1 : 0))); return C('#ffffff').lerp(blue, k * .85); }]]);
  },
};
function gate(c) {
  const cloth = new T.PlaneGeometry(.78, .56, 20, 8), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 + p.getY(i) * 3) * .035); cloth.computeVertexNormals(); const back = cloth.clone(); back.index.array.reverse(); back.computeVertexNormals();
  const stripe = q => Math.abs(q.y - 1.62) < .06 ? C('#ffffff') : C(c), pole = x => [[cyl(.021, .024, 2, 12, 1), c, at(x, 1, 0)], [ball(.026, 10), c, at(x, 2, 0)], [cyl(.045, .05, .16, 12), '#22252d', at(x, .06, 0)]];
  return join([...pole(-.39), ...pole(.39), [cloth, stripe, at(0, 1.62, 0)], [back, stripe, at(0, 1.62, 0)]]);
}

/* ridges and valleys for the horizon: a big half ring around the skier */
export function rangeGeo() {
  const A = 420, R = 84, P = [], I = [], G = new Float32Array((A + 1) * (R + 1) * 3);
  const ridge = (x, y) => { let s = 0, a = .55, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(noise(x, y, i * 11) * 2 - 1); n *= n * w; w = clamp(n * 1.9, 0, 1); s += n * a; a *= .48; x = x * 2.07 + 5.3; y = y * 2.07 + 1.9; } return s; };
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = mix(-1.75, 1.75, i / A), v = j / R, r = mix(520, 2500, v ** 1.25), x = Math.sin(a) * r, z = -Math.cos(a) * r;
    const valley = step(.06, .5, Math.abs(a + Math.sin(r / 420) * .12)), up = step(.0, .42, v) * mix(.42, 1, valley) * (1 - .35 * step(.8, 1, v));
    P.push(x, -330 + ridge(x / 640 + 20, z / 640 + 40) * 720 * up + fbm(x / 60, z / 60, 0, 3) * 26 * up + v * 60, z); if (i < A && j < R) { const q = j * (A + 1) + i; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/* a box whose texture keeps its real size; grain runs along the longest side */
export function box(x, y, z) { const g = new T.BoxGeometry(x, y, z), u = g.attributes.uv, f = [[z, y], [z, y], [x, z], [x, z], [x, y], [x, y]], o = Math.abs(x * 3.7 + y * 5.1 + z * 7.3) % 1; for (let i = 0; i < 24; i++) { const [a, b] = f[i >> 2], p = u.getX(i) * a, q = u.getY(i) * b; if (b > a) u.setXY(i, q / 2 + o, p / 2 + o); else u.setXY(i, p / 2 + o, q / 2 + o); } return g; }
export const ease = t => t * t * (3 - 2 * t);
export function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
/* weathered wood */
export const planks = () => canvasTex(256, 256, (q, w) => { const im = q.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const g = fbm(x / 60, y / 5, 1, 3), f = noise(x / 6, y / 1.5, 40), k = Math.abs(noise(x / 90, y / 9, 7) - .5) < .012 ? .55 : 1, v = clamp((190 + (g - .45) * 190 + (f - .5) * 46) * k, 0, 255); im.data.set([v, v, v, 255], (y * w + x) * 4); } q.putImageData(im, 0, 0); });

/* skin over a line of rings [x, y, z, half width, half height]: for bodies, necks and legs */
export function sweep(st, seg = 34, ring = 22) {
  const c = new T.CatmullRomCurve3(st.map(a => new T.Vector3(a[0], a[1], a[2])), false, 'centripetal'), P = [], I = [], X = new T.Vector3(1, 0, 0), n = st.length - 1, pick = (t, k) => { const i = Math.min(n - 1, Math.floor(t)), f = t - i, p = st[Math.max(0, i - 1)][k], a = st[i][k], b = st[i + 1][k], q = st[Math.min(n, i + 2)][k]; return Math.max(.001, a + .5 * f * (b - p + f * (2 * p - 5 * a + 4 * b - q + f * (3 * (a - b) + q - p)))); };
  for (let j = 0; j <= seg; j++) { const u = j / seg, p = c.getPoint(u), t = c.getTangent(u), up = new T.Vector3().crossVectors(t, X).normalize(), sd = new T.Vector3().crossVectors(up, t), rx = pick(u * n, 3), ry = pick(u * n, 4); for (let i = 0; i <= ring; i++) { const a = i / ring * Math.PI * 2, ca = Math.cos(a) * rx, sa = Math.sin(a) * ry; P.push(p.x + sd.x * ca + up.x * sa, p.y + sd.y * ca + up.y * sa, p.z + sd.z * ca + up.z * sa); if (j < seg && i < ring) { const q = j * (ring + 1) + i; I.push(q, q + 1, q + ring + 1, q + 1, q + ring + 2, q + ring + 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const q = g.attributes.normal; for (let j = 0; j <= seg; j++) { const a = j * (ring + 1), b = a + ring, x = q.getX(a) + q.getX(b), y = q.getY(a) + q.getY(b), z = q.getZ(a) + q.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) q.setXYZ(i, x / l, y / l, z / l); }
  /* the skin must face out */
  const m = Math.floor(seg / 2) * (ring + 1), v = new T.Vector3().fromBufferAttribute(g.attributes.position, m).sub(c.getPoint(Math.floor(seg / 2) / seg)); if (v.dot(new T.Vector3().fromBufferAttribute(q, m)) < 0) { g.index.array.reverse(); for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); } return g;
}

/* red deer in winter coat. The body is one skin from tail to nose; the legs hang on hips and knees and gallop */
const FUR = (p, n) => { const g = fbm(p.x * 22, p.y * 22, p.z * 7, 3); let c = C('#7d5a3e').lerp(C('#4e3524'), clamp(n.y * .5 + (g - .4) * 1.1, 0, .85)); c = c.lerp(C('#b9a184'), step(-.25, -.8, n.y)); c = c.lerp(C('#e6d9c0'), step(.5, .57, p.z) * step(1.12, 1.02, p.y)); c = c.lerp(C('#5b4a3c'), step(-.52, -.66, p.z) * step(1.5, 1.3, p.y) * .55); if (p.z < -1.2) c = c.lerp(C('#1a1412'), step(-1.2, -1.232, p.z)); return c; };
const LEG = lim => (p, n) => C('#6d4e36').lerp(C('#3a291d'), clamp(fbm(p.x * 20, p.y * 6, p.z * 20, 3) + (p.y < -.2 ? .3 : 0), 0, 1)).lerp(C('#14100e'), step(lim, lim - .02, p.y));
export function deerParts() {
  const body = sweep([[0, .97, .63, .01, .01], [0, .97, .6, .1, .12], [0, 1.0, .47, .17, .2], [0, 1.0, .25, .185, .215], [0, .97, 0, .19, .235], [0, .97, -.25, .185, .26], [0, 1.02, -.43, .155, .25], [0, 1.14, -.57, .11, .2], [0, 1.3, -.67, .083, .15], [0, 1.46, -.75, .07, .115], [0, 1.57, -.83, .07, .092], [0, 1.59, -.93, .068, .08], [0, 1.555, -1.04, .053, .062], [0, 1.51, -1.15, .038, .045], [0, 1.487, -1.215, .033, .036], [0, 1.478, -1.25, .004, .004]], 72, 30);
  const p = [[body, FUR]]; for (const d of [-1, 1]) { const ear = sweep([[0, 0, 0, .012, .008], [0, .07, 0, .034, .012], [0, .14, 0, .026, .009], [0, .19, 0, .002, .002]], 14, 12); p.push([ear, '#6b4d37', at(d * .062, 1.635, -.86, .2, 0, -d * 1.05)]); p.push([ball(.0135, 14), '#0b0908', at(d * .061, 1.585, -.965)]); } p.push([sweep([[0, 1.05, .6, .02, .012], [0, .99, .665, .04, .018], [0, .88, .68, .022, .012], [0, .83, .675, .002, .002]], 14, 12), '#d9c6a4']);
  const horn = [], tube = (pts, r) => sweep(pts.map((a, i) => [...a, mix(r, r * .35, i / (pts.length - 1)), mix(r, r * .35, i / (pts.length - 1))]), 22, 10); for (const d of [-1, 1]) for (const [pts, r] of [[[[.035, 1.64, -.87], [.12, 1.8, -.8], [.24, 1.99, -.72], [.27, 2.2, -.76], [.22, 2.36, -.86]], .019], [[[.06, 1.69, -.85], [.09, 1.72, -.98], [.1, 1.8, -1.07]], .013], [[[.17, 1.88, -.77], [.2, 1.9, -.9], [.21, 1.98, -.98]], .012], [[[.265, 2.1, -.74], [.35, 2.2, -.76], [.38, 2.31, -.82]], .011]]) horn.push([tube(pts.map(([x, y, z]) => [x * d, y, z]), r), q => C('#5a4330').lerp(C('#c8b48f'), step(1.8, 2.35, q.y))]);
  const up = (b, c) => join([[sweep([[0, .1, 0, .02, .05], [0, .02, 0, b * .8, b * 1.2], [0, -.16, -.01, b * .62, b * .95], [0, -.33, 0, c * 1.1, c * 1.35], [0, -.43, 0, c, c * 1.1]], 22, 16), LEG(-9)]]), low = l => join([[sweep([[0, .03, 0, .02, .026], [0, 0, 0, .036, .043], [0, -.1, 0, .023, .026], [0, -l + .1, 0, .019, .022], [0, -l + .05, -.005, .027, .032], [0, -l, -.03, .03, .042], [0, -l - .035, -.04, .028, .046], [0, -l - .036, -.04, .002, .002]], 28, 14), LEG(-l + .015)]]);
  return { body: join(p), horn: join(horn), fu: up(.088, .04), fl: low(.42), hu: up(.135, .05), hl: low(.45) };
}
/* a ball of packed snow with lumps and bits of ice in it */
export const snowball = () => { const g = rough(new T.SphereGeometry(1, 64, 44), p => { const a = fbm(p.x * 2.1 + 5, p.y * 2.1, p.z * 2.1, 4), b = 1 - Math.abs(noise(p.x * 4.2, p.y * 4.2 + 9, p.z * 4.2) * 2 - 1); return (a - .46) * .34 + b * b * .07; }); return join([[g, p => C('#ffffff').lerp(C('#a9c4dd'), clamp((1.02 - p.length()) * 5 + (fbm(p.x * 6, p.y * 6, p.z * 6, 3) - .5) * .5, 0, .7))]]); };

/* what floats inside the power-up bubbles */
export const powerGeo = {
  shield: () => { const s = new T.Shape(); s.moveTo(0, .3); s.bezierCurveTo(.1, .23, .18, .21, .25, .21); s.bezierCurveTo(.27, -.02, .18, -.2, 0, -.31); s.bezierCurveTo(-.18, -.2, -.27, -.02, -.25, .21); s.bezierCurveTo(-.18, .21, -.1, .23, 0, .3); const e = (d, k) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 5, curveSegments: 24 }).translate(0, 0, -d / 2).scale(k, k, 1); return join([[e(.05, 1), '#dfe7ef'], [e(.09, .78), '#2f7fe0'], [e(.12, .3), '#ffffff']]); },
  magnet: () => { const p = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * i / 20; p.push([Math.cos(a) * .17, .04 + Math.sin(a) * .17]); } const line = [[.17, -.1], ...p, [-.17, -.1]].map(a => new T.Vector3(a[0], a[1], 0)), arm = new T.TubeGeometry(new T.CatmullRomCurve3(line), 60, .068, 18), tip = new T.CylinderGeometry(.07, .07, .13, 22); return join([[arm, '#d3202b'], [tip, '#e9eef3', at(.17, -.16, 0)], [tip, '#e9eef3', at(-.17, -.16, 0)]]); },
  boost: () => { const s = new T.Shape(), pts = [[.09, .32], [-.17, -.04], [-.025, -.04], [-.09, -.32], [.18, .07], [.035, .07]]; s.moveTo(...pts[0]); for (const q of pts.slice(1)) s.lineTo(...q); return join([[new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .02, bevelThickness: .025, bevelSegments: 4 }).translate(0, 0, -.03), '#ffc21c']]); },
};
let bo; export const boulder = () => bo ||= rough(new T.SphereGeometry(1, 30, 20), p => (fbm(p.x * 1.4 + 3, p.y * 1.4, p.z * 1.4, 3) - .44) * .7);
