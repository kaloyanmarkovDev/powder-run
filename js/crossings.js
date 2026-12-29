/* Gorges and rivers: rock walls, water and ice, timber bridges, safety nets and signs */
import * as T from '../vendor/three.module.min.js';
import { hash } from './course.js';
import { mix, clamp, C, noise, fbm, at, cyl, join, box, planks, canvasTex, ease, boulder } from './shapes.js';

export const LIP = 9.6; /* metres of snow on both sides that belong to the gorge's own, finer ground */
const st = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));

export class Crossings {
  /* snow: makes a snow material; { rock: 1 } turns steep ground into rock */
  constructor(scene, snow, GLSL) {
    this.scene = scene; this.list = []; this.time = { value: 0 }; this.air = { value: C('#fff') };
    const wood = planks(); wood.wrapS = wood.wrapT = T.RepeatWrapping; this.wood = new T.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 1.4, vertexColors: true, roughness: .92 });
    this.rock = snow({ rock: 1, air: this.air }); this.snow = snow({}); this.white = new T.MeshStandardMaterial({ color: '#f3f6fb', roughness: .8 }); this.ice = new T.MeshStandardMaterial({ color: '#cfe6f5', roughness: .12, transparent: true, opacity: .8 });
    /* safety net: orange mesh with a hem, cut out of a picture */
    const nt = canvasTex(256, 256, q => { q.clearRect(0, 0, 256, 256); q.strokeStyle = '#e4551c'; q.lineWidth = 5; for (let i = -8; i < 17; i++) { q.beginPath(); q.moveTo(i * 32, 0); q.lineTo(i * 32 + 256, 256); q.moveTo(i * 32 + 256, 0); q.lineTo(i * 32, 256); q.stroke(); } q.fillStyle = '#c93f12'; q.fillRect(0, 0, 256, 15); q.fillRect(0, 241, 256, 15); }); nt.wrapS = T.RepeatWrapping; this.net = new T.MeshStandardMaterial({ map: nt, alphaTest: .4, side: T.DoubleSide, roughness: .7 });
    /* half frozen water: dark current in the middle, ice from the banks, drifting floes */
    this.water = new T.MeshStandardMaterial({ color: '#0c2b36', roughness: .08, metalness: 0 }); this.water.onBeforeCompile = s => {
      s.uniforms.tm = this.time; s.vertexShader = 'varying vec2 vU;varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv;vP=position.xz;');
      s.fragmentShader = 'varying vec2 vU;varying vec2 vP;uniform float tm;float iceM;float edgeM;\n' + GLSL + `vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;float id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float h=hh(i+g);vec2 o=vec2(h,hh(i+g+17.))*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;id=h;}else if(d<b)b=d;}return vec3(a,b-a,id);}
        float wv(vec2 p){return fb(vec2(p.x*.5-tm*1.1,p.y*1.3))+.5*fb(vec2(p.x*1.4-tm*1.9,p.y*2.6+tm*.2));}\n`
        + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float bank=min(vU.y,1.-vU.y);float shelf=smoothstep(.30,.22,bank+(fb(vP*.42)-.5)*.34);vec2 fp=vec2(vP.x-tm*.55,vP.y)*.42;vec3 v=vor(fp+fb(fp*1.3)*.35);float floe=step(.42,v.z)*smoothstep(.05,.1,v.y)*smoothstep(.62,.5,v.x);
        iceM=max(shelf,floe*.96);edgeM=max(smoothstep(0.,.5,shelf)*smoothstep(1.,.5,shelf),0.);float fo=smoothstep(.93,1.1,wv(vP))*.5;vec3 ic=mix(vec3(.55,.74,.84),vec3(.93,.96,1.),smoothstep(.3,.62,fb(vP*1.6)+shelf*.12));diffuseColor.rgb=mix(diffuseColor.rgb+fo*vec3(.6,.72,.75),ic,iceM);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.68,.78),edgeM*.7);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.07,.62,iceM);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float e=.05;float a=wv(vP),b=wv(vP+vec2(e,0.)),c=wv(vP+vec2(0.,e));vec2 gr=vec2(b-a,c-a)/e*.16*(1.-iceM);float k=fb(vP*3.),l=fb((vP+vec2(e,0.))*3.),m=fb((vP+vec2(0.,e))*3.);gr+=vec2(l-k,m-k)/e*.12*iceM;normal=normalize(normal-(viewMatrix*vec4(gr.x,0.,gr.y,0.)).xyz);}`);
    };
    /* mist that hangs in the deep gorges */
    const mt = canvasTex(128, 128, q => { const g = q.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, '#ffffff88'); g.addColorStop(.5, '#ffffff33'); g.addColorStop(1, '#fff0'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); }); this.mist = new T.PointsMaterial({ map: mt, size: 26, transparent: true, opacity: .5, depthWrite: false });
    this.signs = {}; this.stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
  }
  sign(text) {
    if (this.signs[text]) return this.signs[text]; const lines = text.split('|'), t = canvasTex(512, 256, (q, w, h) => { q.fillStyle = '#ffb21c'; q.fillRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#17191f'; q.lineWidth = 12; q.strokeRect(14, 14, w - 28, h - 28); q.font = `800 ${lines.length > 1 ? 98 : 128}px "Barlow Condensed","Arial Narrow",sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; lines.forEach((l, i) => q.fillText(l, w / 2, h / 2 + 6 + (i - (lines.length - 1) / 2) * 100, w - 60)); });
    return this.signs[text] = new T.MeshStandardMaterial({ map: t, roughness: .55 });
  }
  /* parts of the main ground that a gorge replaces, as [from, to] */
  holes() { const h = this.list.filter(g => g.todo.length < g.n).map(g => [g.X.s0 - LIP, g.X.s1 + LIP]); while (h.length < 4) h.push([1e9, 1e9]); return h.slice(0, 4).flat(); }
  clear() { while (this.list.length) this.drop(this.list.shift()); }
  drop(g) { this.scene.remove(g.group); g.group.traverse(o => { if (o.geometry && !o.keep) o.geometry.dispose(); }); }
  stream(c, s, see) {
    /* a gorge is built far away in the fog, one part per frame, so the game never stutters */
    let ch = false; const near = this.list.some(g => g.todo.length && g.X.s0 < s + 150); do { const g = this.list.find(q => q.todo.length); if (!g) break; g.todo.shift()(); if (g.todo.length === g.n - 1) ch = true; } while (near); for (const X of c.xs) if (X.s0 < s + see && X.s1 > s - 24 && !this.list.some(g => g.X === X)) this.list.push(this.build(c, X));
    while (this.list.length && this.list[0].X.s1 < s - 24) { this.drop(this.list.shift()); ch = true; } return ch;
  }

  build(c, X) {
    const group = new T.Group(), y0 = c.y(X.a, X.s0), z0 = -X.s0; group.position.set(0, y0, z0); this.scene.add(group);
    const add = (g, m, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; };
    const river = X.kind === 'river', L = X.s1 - X.s0, floor = c.y(X.a, X.s0) - X.depth;
    const wg = new T.PlaneGeometry(200, L + 4, 40, 4); wg.rotateX(-Math.PI / 2); const wm = add(wg, this.water, false); wm.position.set((X.a + X.b) / 2, floor - y0 + (river ? .75 : 1.2), -L / 2);
    if (!river) { const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = X.a + (hash(X.i, i, 1) - .5) * 190; p[i * 3 + 1] = -X.depth + 2 + hash(X.i, i, 2) * 13; p[i * 3 + 2] = -hash(X.i, i, 3) * L; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, this.mist); m.frustumCulled = false; group.add(m); }
    const todo = [() => { this.walls(c, X, y0, add); group.visible = true; }, () => river && this.boulders(c, X, y0, add), () => this.bridge(c, X, y0, add), () => this.fences(c, X, y0, add)]; group.visible = false; return { X, group, todo, n: todo.length };
  }

  /* one sheet of ground from snow to edge, down the wall, over the floor and up again */
  walls(c, X, y0, add) {
    const N = 170, A = 9, W = 26, F = 8, rows = A + W + F + W + A, L = X.s1 - X.s0, P = new Float32Array(N * (rows + 1) * 3), E = new Float32Array(N * (rows + 1) * 3), D = new Float32Array(N * (rows + 1)), I = [], river = X.kind === 'river', mid = (X.a + X.b) / 2; let i = 0;
    for (let r = 0; r <= rows; r++) for (let k = 0; k < N; k++) {
      const u = k / (N - 1) * 2 - 1, off = Math.sign(u) * (Math.abs(u) * 26 + Math.abs(u) ** 3 * 86);
      /* the edge wanders, but never into the way */
      const far = st(4, 14, Math.abs(off)); let e0 = X.s0 + .15 + (noise(off * .55, X.i * 9) - .2) * (.5 + far * 2.2); let e1 = X.s1 - .15 - (noise(off * .55, X.i * 9 + 5) - .2) * (.5 + far * 2.2); const wide = river ? st(13, 46, Math.abs(off)) * 8.6 : 0; e0 -= wide; e1 += wide; let s, down = 0, wall = 0;
      if (r <= A) { const t = r / A; s = mix(X.s0 - LIP - .5, e0, 1 - (1 - t) ** 1.5); } else if (r <= A + W) { wall = ((r - A) / W) ** 1.35; s = e0; } else if (r < A + W + F) { s = mix(e0, e1, 0); down = 1; } else if (r <= A + W * 2 + F) { wall = (1 - (r - A - W - F) / W) ** 1.35; s = e1; } else { const t = (r - A - W * 2 - F) / A; s = mix(e1, X.s1 + LIP + .5, t ** 1.5); }
      const cx = c.cx(s), hw = c.hw(s), x = cx + off, top = c.y(x, s, cx, hw), close = river ? st(74, 52, Math.abs(off)) : st(108, 84, Math.abs(off)), low = c.y(cx, X.s0) - X.depth + (fbm(x * .12, X.i, 3, 3) - .4) * (river ? .9 : 5); let y = top, z = s;
      const near = r < A + W + F / 2, depth = (top - low) * close; if (wall > 0 || down) {
        const f = down ? 1 : wall; y = top - .28 * far * (1 - f) - depth * f; const run = river ? Math.min((e1 - e0) * (.27 + .16 * st(14, 40, Math.abs(off))), depth * .9) : depth * .13; const m = river ? Math.sin(f * Math.PI * .92) ** .6 : Math.min(1, f * 14) * (1 - f * .5);
        const led = (Math.abs(((y * .34 + noise(x * .07, 3, X.i) * 3) % 1 + 1) % 1 - .5) - .25) * 1.1, bump = (fbm(x * .16, y * .1, X.i * 3 + (near ? 0 : 50), 4) - .46) * (river ? 1.5 : 5.6) + led * (river ? .1 : .8) + (river ? 0 : (1 - Math.abs(noise(x * .11 + y * .03, X.i * 5, near ? 1 : 8) * 2 - 1)) * -2.6 + (noise(x * .5, y * .45, 7) - .5) * 1.1); z = near ? e0 + run * f + bump * m : e1 - run * f - bump * m;
        if (down) { const t = (r - A - W) / F, a = e0 + run, b = e1 - run; z = mix(a, b, t); y -= Math.sin(t * Math.PI) * (river ? 1.1 : 2); }
      } else if (r === 0 || r === rows) y -= .05; else { const t = near ? st(X.s0 - 1.6, e0, s) : st(X.s1 + 1.6, e1, s); y -= t * t * .28 * far; }
      P[i * 3] = x; P[i * 3 + 1] = y - y0; P[i * 3 + 2] = -(z - X.s0); E[i * 3] = Math.abs(off) - hw; E[i * 3 + 1] = off; E[i * 3 + 2] = z; D[i] = Math.max(0, top - y); i++;
      if (r < rows && k < N - 1) { const q = r * N + k; I.push(q, q + 1, q + N, q + 1, q + N + 1, q + N); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('edge', new T.BufferAttribute(E, 3)); g.setAttribute('dep', new T.BufferAttribute(D, 1)); g.setIndex(I); g.computeVertexNormals();
    /* the outer rows meet the main ground, so they must be lit like it */
    const q = g.attributes.normal; for (const r of [0, 1, rows - 1, rows]) for (let k = 0; k < N; k++) { const j = r * N + k, x = P[j * 3], s = E[j * 3 + 2], nx = c.y(x - .6, s) - c.y(x + .6, s), nz = c.y(x, s + .6) - c.y(x, s - .6), l = Math.hypot(nx, 1.2, nz); q.setXYZ(j, nx / l, 1.2 / l, nz / l); }
    add(g, this.rock);
  }

  /* rounded river stones with snow hats, standing in the current */
  boulders(c, X, y0, add) {
    const L = X.s1 - X.s0, p = []; for (let i = 0; i < 26; i++) { const x = (X.a + X.b) / 2 + (hash(X.i, i, 60) - .5) * 70, s = X.s0 + L * (.24 + hash(X.i, i, 61) * .52), k = .35 + hash(X.i, i, 62) ** 2 * 1.1; if (Math.abs(x - c.bx(X, s)) < X.w + .8) continue; p.push([boulder(), '#ffffff', at(x, -X.depth + .55 + k * .1, -(s - X.s0), 0, hash(X.i, i, 63) * 6, 0, k * 1.2, k * .85, k)]); }
    const g = join(p); const v = g.attributes.position, n = g.attributes.normal, q = g.attributes.color; for (let i = 0; i < v.count; i++) { const f = fbm(v.getX(i) * 2, v.getY(i) * 3, v.getZ(i) * 2, 3), w = st(.45, .7, n.getY(i) + (f - .45) * .5) * st(-X.depth + .8, -X.depth + 1.05, v.getY(i)), a = .1 + f * .24; q.setXYZ(i, mix(a, .92, w), mix(a, .95, w), mix(a * 1.05, 1, w)); } add(g, this.stone);
  }
  bridge(c, X, y0, add) {
    const w = X.w, parts = [], P = (g, col, m) => parts.push([g, col, m]), L = X.s1 - X.s0, dir = -Math.atan2(X.b - X.a, L), mid = s => c.bx(X, s), top = s => c.y(c.cx(s), s) - y0, r = (a, b = 0) => hash(X.i * 31 + c.seed, a, b), pit = s => Math.atan((top(s + .5) - top(s - .5)));
    const tone = k => { const a = C('#8d6b4b').lerp(C('#5d4632'), r(k, 1)).lerp(C('#8f8a80'), r(k, 2) * .45); return '#' + a.getHexString(); }, hole = (s, m = 0) => X.g0 && s > X.g0 - m && s < X.g1 + m, a = X.s0 - 1.1, b = X.s1 + 1.1;
    /* deck: planks one by one, none quite straight */
    for (let s = a, k = 0; s < b; k++) {
      const pw = .24 + r(k, 3) * .07, ss = s + pw / 2; s += pw + .018; const edge = X.g0 ? Math.min(Math.abs(ss - X.g0), Math.abs(ss - X.g1)) : 9; if (hole(ss)) continue; let len = w * 2 + .5 + (r(k, 4) - .5) * .22, dx = (r(k, 5) - .5) * .1, tilt = 0, ry = (r(k, 6) - .5) * .02, sag = 0;
      if (edge < .75) { len *= .45 + r(k, 7) * .4; dx = (r(k, 8) - .5) * w * .9; tilt = (r(k, 9) - .5) * .22; ry = (r(k, 10) - .5) * .3; sag = .05 + r(k, 11) * .12; }
      P(box(len, .075, pw), tone(k), at(mid(ss) + dx, top(ss) - .075 - sag, -(ss - X.s0), pit(ss) + (edge < .75 ? (ss < X.g0 ? -.16 : .16) * r(k, 12) : 0), dir + ry, tilt));
    }
    /* long beams, kerbs of round logs, posts */
    const spans = X.g0 ? [[a, X.g0 - .1], [X.g1 + .1, b]] : [[a, b]], seg = 2.2;
    for (const [p, q] of spans) for (let s = p, n = Math.max(1, Math.round((q - p) / seg)), k = 0; k < n; k++) {
      const s1 = p + (q - p) * k / n, s2 = p + (q - p) * (k + 1) / n, m = (s1 + s2) / 2, len = (s2 - s1) / Math.cos(pit(m)) + .06; for (const d of [-1, -.33, .33, 1]) P(box(.2, .34, len), '#6a4e37', at(mid(m) + d * (w - .15), top(m) - .3, -(m - X.s0), pit(m), dir, 0));
      for (const d of [-1, 1]) P(cyl(.085, .1, len + .1, 12), '#7d5c41', at(mid(m) + d * (w + .1), top(m) + .07, -(m - X.s0), Math.PI / 2 + pit(m), 0, d * .004 - dir));
    }
    for (const d of [-1, 1]) for (const [s, h] of [[a + .3, 1.55], [b - .3, 1.55]]) { P(cyl(.12, .145, h + 1.2, 14), '#674a34', at(mid(s) + d * (w + .32), top(s) + h / 2 - .55, -(s - X.s0))); P(cyl(.125, .125, .16, 14), '#c8321f', at(mid(s) + d * (w + .32), top(s) + h - .22, -(s - X.s0))); }
    /* broken ends: split beams and a plank that still hangs on */
    if (X.g0) for (const [s, o] of [[X.g0, 1], [X.g1, -1]]) for (let k = 0; k < 7; k++) { const x = mid(s) + (k / 6 - .5) * 2 * (w - .1); P(new T.ConeGeometry(.05 + r(k, 20) * .05, .35 + r(k, 21) * .8, 5), '#c39a6b', at(x, top(s) - .3 + (r(k, 22) - .5) * .2, -(s + o * (.12 + r(k, 23) * .25) - X.s0), o > 0 ? -Math.PI / 2 : Math.PI / 2, 0, (r(k, 24) - .5) * .4)); if (k % 3 === 1) P(box(.24, .07, 1.5 + r(k, 25)), tone(k + 90), at(x, top(s) - 1, -(s + o * .16 - X.s0), Math.PI / 2 + (r(k, 26) - .5) * .5, (r(k, 27) - .5) * .8, 0)); }
    /* timber legs that stand on ledges of the walls */
    const deep = X.kind === 'river' ? X.depth : Math.min(X.depth, 17), nb = X.kind === 'river' ? 2 : 3; for (let j = 0; j < nb; j++) {
      const s = mix(X.s0, X.s1, (j + 1) / (nb + 1)); if (hole(s, .6)) continue; const x = mid(s), y = top(s) - .5, z = -(s - X.s0), g = X.kind === 'river' ? deep : (j === 1 ? deep * 1.9 : deep * 1.2); P(box(w * 2 + 1.1, .3, .3), '#5f4531', at(x, y, z, 0, dir));
      for (const d of [-1, 1]) { P(cyl(.15, .19, g, 12), '#664a35', at(x + d * (w * .8 + g * .055), y - g / 2, z, 0, 0, d * .11)); } for (let h = 2.2; h < g; h += 3.1) { const hw = w * .8 + h * .11; P(box(hw * 2 + .7, .2, .16), '#6b4f39', at(x, y - h, z)); for (const d of [-1, 1]) P(box(Math.hypot(hw * 2, 3.1), .14, .1), '#5b4230', at(x, y - h - 1.55, z + d * .1, 0, 0, d * Math.atan2(3.1, hw * 2))); }
    }
    add(join(parts), this.wood);
    /* snow on the planks: deep in the middle, blown off in places, so the wood shows */
    for (const [p, q] of spans) {
      const nx = 26, nz = Math.ceil((q - p) * 4), g = new T.PlaneGeometry(1, 1, nx, nz), v = g.attributes.position, e = new Float32Array(v.count * 3); for (let k = 0; k < v.count; k++) {
        const u = v.getX(k) * 2, t = .5 - v.getY(k), s = p + t * (q - p), x = u * (w + .05), rag = Math.min(s - p, q - s), n = fbm(x * .9 + X.i * 7, s * .7, 1, 4), h = .12 * st(.95, .5, Math.abs(u) + (n - .45) * 1.1) * st(0, .9, rag + (n - .45) * 2) + (n - .56) * .34; v.setXYZ(k, mid(s) + x, top(s) - .035 + Math.min(.075, h), -(s - X.s0)); e.set([3, x, s], k * 3);
      } g.index.array.reverse(); g.setAttribute('edge', new T.BufferAttribute(e, 3)); g.computeVertexNormals(); const ny = g.attributes.normal; if (ny.getY(Math.floor(v.count / 2)) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } add(g, this.snow, false);
    }
    /* icicles under the edge of the deck */
    const ic = []; for (let k = 0; k < 70; k++) { const s = mix(a + 1, b - 1, r(k, 40)); if (hole(s, .4)) continue; const h = .12 + r(k, 41) ** 2 * .75, d = r(k, 42) > .5 ? 1 : -1; ic.push([new T.ConeGeometry(.018 + h * .035, h, 7), '#ffffff', at(mid(s) + d * (w + .16), top(s) - .16 - h / 2, -(s - X.s0), Math.PI)]); } const ig = join(ic); ig.deleteAttribute('color'); add(ig, this.ice, false);
  }

  fences(c, X, y0, add) {
    const parts = [], y = (x, s) => c.y(x, s) - y0; if (X.kind !== 'river') {
      const V = [], U = [], I = [], n = 24; for (const d of [-1, 1]) {
        let len = 0, px, ps; for (let k = 0; k <= n; k++) { const s = X.s0 - 24 + 23.4 * k / n, q = c.net(s), x = q.x + d * (q.w + .45), sag = Math.abs(Math.sin(k * Math.PI / 3)) * .1; if (k) len += Math.hypot(x - px, s - ps); px = x; ps = s; const b = V.length / 3; V.push(x + Math.sin(k * 2) * .03, y(x, s) - .06, -(s - X.s0), x, y(x, s) + 1.22 - sag, -(s - X.s0)); U.push(len / 1.2, 0, len / 1.2, 1); if (k) I.push(b - 2, b, b - 1, b, b + 1, b - 1); if (k % 3 === 0) parts.push([cyl(.028, .032, 1.6, 9), '#d8dde3', at(x + d * .05, y(x, s) + .68, -(s - X.s0))], [cyl(.034, .034, .12, 9), '#c8321f', at(x + d * .05, y(x, s) + 1.43, -(s - X.s0))]); }
      } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); add(g, this.net);
    }
    const board = (text, x, s, ry = 0) => { const b = y(x, s); parts.push([cyl(.05, .06, 2.6, 10), '#6a4c36', at(x - .62, b + 1.05, -(s - X.s0))], [cyl(.05, .06, 2.6, 10), '#6a4c36', at(x + .62, b + 1.05, -(s - X.s0))], [box(1.86, .98, .05), '#3b2c21', at(x, b + 1.85, -(s - X.s0) - .01, 0, ry)]); const m = add(new T.PlaneGeometry(1.78, .9), this.sign(text)); m.position.set(x, b + 1.85, -(s - X.s0) + .022); };
    const s = X.s0 - 33, k = c.cx(s), hw = c.hw(s) + 1.1, t = X.kind === 'cliff' ? 'BRIDGE' : X.kind === 'broken' ? 'BRIDGE OUT|JUMP' : 0; if (t) for (const d of [-1, 1]) board(t, k + d * hw, s); else for (const d of [-1, 1]) board(Math.sign(X.off) === d ? 'BRIDGE' : 'JUMP', k + d * hw, s);
    add(join(parts), this.wood);
  }
  update(time, air, night) { this.time.value = time; this.air.value.copy(air); this.mist.color.copy(air); this.mist.opacity = .42 - night * .2; for (const g of this.list) g.group.children.forEach(o => { if (o.isPoints) o.position.x = Math.sin(time * .05) * 6; }); }
}
