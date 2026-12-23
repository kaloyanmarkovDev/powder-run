/* Everything you see on the mountain (three.js) */
import * as T from '../vendor/three.module.min.js';
import { hash } from './course.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), C = h => new T.Color(h);

/* travel-poster palettes, one per stage */
const THEMES = [
  { sky: '#1f6fc4', low: '#ffe3b8', snow: '#ffffff', shade: '#6d9fe0', sun: '#ffe9c4', si: 1.75, hi: 1.35, far: 260, peak: '#3c6ea8', fall: .25 },
  { sky: '#e4682f', low: '#ffd76b', snow: '#fff1d6', shade: '#b97f9d', sun: '#ffc56b', si: 1.9, hi: 1.25, far: 250, peak: '#9c4a5c', fall: .1 },
  { sky: '#7c1f3d', low: '#ff8f5e', snow: '#ffe4d8', shade: '#8a5488', sun: '#ff9c6b', si: 1.9, hi: 1.25, far: 240, peak: '#57204a', fall: .15 },
  { sky: '#8fa6b8', low: '#dfe8ec', snow: '#ffffff', shade: '#9db4c6', sun: '#ffffff', si: 1.2, hi: 2.1, far: 120, peak: '#a9bccb', fall: 1 },
  { sky: '#0a1440', low: '#2f5a9e', snow: '#d5e4ff', shade: '#25407e', sun: '#a9c6ff', si: 1.7, hi: 1.35, far: 190, peak: '#14265e', fall: .3 },
].map(t => ({ ...t, sky: C(t.sky), low: C(t.low), snow: C(t.snow), shade: C(t.shade), sun: C(t.sun), peak: C(t.peak) }));

/* join coloured pieces into one flat-shaded shape */
function join(parts) {
  const P = [], N = [], K = [];
  for (const [geo, color, m] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); g.computeVertexNormals();
    const c = C(color); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) K.push(c.r, c.g, c.b);
  }
  const o = new T.BufferGeometry();
  for (const [k, a] of [['position', P], ['normal', N], ['color', K]]) o.setAttribute(k, new T.Float32BufferAttribute(a, 3));
  return o;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 7) => new T.CylinderGeometry(a, b, h, n), ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);

function treeGeo() {
  const p = [[cyl(.16, .22, 1), '#5b3a2a', at(0, .4, 0)]];
  [[1.5, 1.7, 1.5], [1.18, 1.5, 2.45], [.82, 1.4, 3.35]].forEach(([r, h, y], i) => {
    p.push([new T.ConeGeometry(r, h, 8), ['#17513f', '#1c614a', '#237356'][i], at(0, y, 0, 0, i)]);
    p.push([new T.ConeGeometry(r * .66, h * .6, 8), '#ffffff', at(0, y + h * .235, 0, 0, i)]);
  });
  return join(p);
}
const GEO = {
  tree: treeGeo,
  rock: () => join([[ball(1, 1), '#5d6270', at(0, .25, 0, .3, .2, 0)], [ball(.8, 1), '#ffffff', at(.05, .62, -.05, 0, .5, 0)]]),
  snowman: () => join([[ball(.75, 2), '#ffffff', at(0, .6, 0)], [ball(.52, 2), '#ffffff', at(0, 1.5, 0)], [ball(.36, 2), '#ffffff', at(0, 2.16, 0)], [new T.ConeGeometry(.07, .4, 6), '#f58220', at(0, 2.16, .5, Math.PI / 2)],
    [ball(.05, 0), '#222', at(-.13, 2.26, .32)], [ball(.05, 0), '#222', at(.13, 2.26, .32)], [cyl(.4, .4, .12, 10), '#d8262c', at(0, 1.88, 0)], [cyl(.28, .3, .42, 10), '#1d2440', at(0, 2.6, 0)], [cyl(.46, .46, .06, 10), '#1d2440', at(0, 2.42, 0)],
    [cyl(.03, .03, 1, 4), '#5b3a2a', at(-.75, 1.7, 0, 0, 0, 1)], [cyl(.03, .03, 1, 4), '#5b3a2a', at(.75, 1.7, 0, 0, 0, -1)]]),
  log: () => join([[cyl(.34, .34, 3, 9), '#7a4a2c', at(0, .34, 0, 0, 0, Math.PI / 2)], [cyl(.35, .35, .06, 9), '#e0b27c', at(1.5, .34, 0, 0, 0, Math.PI / 2)], [cyl(.35, .35, .06, 9), '#e0b27c', at(-1.5, .34, 0, 0, 0, Math.PI / 2)], [box(2.7, .12, .4), '#ffffff', at(0, .67, 0)]]),
  flagR: () => flag('#d8262c'), flagB: () => flag('#1c4fd1'),
  coin: () => join([0, 1, 2].flatMap(i => [[box(.95, .13, .13), '#ffb800', at(0, 0, 0, 0, 0, i * Math.PI / 3)]]).concat([[cyl(.24, .24, .16, 6), '#ffe07a', at(0, 0, 0, Math.PI / 2)]])),
  ramp: () => {
    const g = new T.BufferGeometry(), w = 2, l = 4.4, h = 1.25;
    const v = [[-w, 0, l / 2], [w, 0, l / 2], [w, h, -l / 2], [-w, h, -l / 2], [-w, 0, -l / 2], [w, 0, -l / 2]], f = [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 0, 3, 4, 1, 5, 2];
    g.setAttribute('position', new T.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); const a = Math.atan2(h, l), L = Math.hypot(h, l);
    return join([[g, '#dff0ff'], [box(.28, .1, L), '#d8262c', at(-1.86, h / 2 + .03, 0, a)], [box(.28, .1, L), '#d8262c', at(1.86, h / 2 + .03, 0, a)], [box(4, .1, .4), '#ffb800', at(0, h - .02, -l / 2 + .2, a)],
      [box(3.4, .06, .3), '#d8262c', at(0, h / 2 + .03, 0, a)], [box(3.4, .06, .3), '#d8262c', at(0, h / 2 + .03 - .3, l * .24, a)]]);
  },
};
function flag(c) { return join([[cyl(.05, .05, 2.3, 6), '#ffffff', at(0, 1.1, 0)], [box(.95, .62, .04), c, at(0, 1.75, 0)], [cyl(.08, .08, .5, 6), c, at(0, .3, 0)]]); }

class Pool {
  constructor(scene, geo, max, glow) {
    this.m = new T.InstancedMesh(geo, glow ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }), max);
    this.m.frustumCulled = false; this.m.castShadow = true; this.free = []; this.o = new T.Object3D();
    this.clear(); scene.add(this.m);
  }
  clear() { this.free = Array.from({ length: this.m.count }, (_, i) => this.m.count - 1 - i); this.o.scale.setScalar(0); this.o.position.set(0, 0, 0); this.o.updateMatrix(); for (let i = 0; i < this.m.count; i++) this.m.setMatrixAt(i, this.o.matrix); this.m.instanceMatrix.needsUpdate = true; }
  add(x, y, z, ry = 0, s = 1, rz = 0) { const i = this.free.pop(); if (i === undefined) return -1; this.set(i, x, y, z, ry, s, rz); return i; }
  set(i, x, y, z, ry, s, rz = 0) { const o = this.o; o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(s); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); this.m.instanceMatrix.needsUpdate = true; }
  drop(i) { if (i < 0) return; this.set(i, 0, 0, 0, 0, 0); this.free.push(i); }
}

/* the skier copies the player: lean, crouch and both arms */
class Skier {
  constructor(scene) {
    const mat = c => new T.MeshLambertMaterial({ color: c, flatShading: true });
    const red = mat('#d8262c'), navy = mat('#16244f'), white = mat('#fff6e6'), gold = mat('#ffb800'), dark = mat('#20222c');
    const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const grp = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
    this.g = new T.Group(); scene.add(this.g); this.body = grp(this.g, 0, 0, 0);
    this.legs = [-1, 1].map(d => {
      const hip = grp(this.body, d * .16, .9, 0); mesh(cyl(.13, .11, .46, 8), navy, hip, 0, -.22);
      const knee = grp(hip, 0, -.45, 0); mesh(cyl(.105, .1, .42, 8), navy, knee, 0, -.2);
      const foot = grp(knee, 0, -.42, 0); mesh(box(.17, .2, .34), white, foot, 0, 0, -.04); mesh(box(.15, .04, 1.95), gold, foot, 0, -.11, -.12); mesh(box(.15, .04, .3), gold, foot, 0, -.05, -1.2).rotation.x = .45;
      return { hip, knee, foot };
    });
    this.torso = grp(this.body, 0, .9, 0);
    mesh(cyl(.27, .21, .62, 9), red, this.torso, 0, .32).scale.z = .72; mesh(cyl(.235, .235, .1, 9), white, this.torso, 0, .2).scale.z = .76; mesh(cyl(.21, .2, .14, 9), navy, this.torso, 0, .02).scale.z = .8;
    const bib = document.createElement('canvas'); bib.width = bib.height = 128; const q = bib.getContext('2d'); q.fillStyle = '#fff6e6'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#16244f'; q.font = '800 104px "Barlow Condensed",sans-serif'; q.textAlign = 'center'; q.fillText('7', 64, 102);
    const bt = new T.CanvasTexture(bib); bt.colorSpace = T.SRGBColorSpace; mesh(new T.PlaneGeometry(.27, .27), new T.MeshLambertMaterial({ map: bt }), this.torso, 0, .42, .2);
    this.head = grp(this.torso, 0, .68, 0); mesh(cyl(.08, .09, .12, 7), mat('#e7b28d'), this.head, 0, 0); mesh(ball(.185, 2), white, this.head, 0, .19); mesh(box(.3, .09, .2), dark, this.head, 0, .19, -.1); mesh(box(.09, .06, .385), red, this.head, 0, .32, 0);
    this.arms = [-1, 1].map(d => {
      const sh = grp(this.torso, d * .29, .56, 0); mesh(cyl(.085, .07, .34, 7), red, sh, 0, -.15);
      const el = grp(sh, 0, -.31, 0); mesh(cyl(.07, .06, .3, 7), red, el, 0, -.13); const h = grp(el, 0, -.3, 0); mesh(ball(.085, 1), navy, h);
      const pole = grp(h, 0, 0, 0); mesh(cyl(.016, .016, 1.05, 5), dark, pole, 0, -.45); mesh(cyl(.06, .06, .02, 8), gold, pole, 0, -.88); pole.rotation.x = -1.1; return { sh, el, a: d * .35, b: d * .35, f: .7 };
    });
    this.c = 0; this.l = 0;
  }
  pose(p, dt) {
    const k = 1 - Math.exp(-dt * 14); this.c += ((p.air ? .25 : .16 + p.tuck * .84) - this.c) * k; this.l += (p.lean - this.l) * k;
    const a = .18 + this.c * .95, L = .87, hip = .06 + .1 + L * Math.cos(a) * .98;
    for (const [i, g] of this.legs.entries()) { const bend = a + (i ? 1 : -1) * this.l * .16; g.hip.position.y = hip; g.hip.rotation.x = bend; g.knee.rotation.x = -2 * bend; g.foot.rotation.x = bend; }
    this.torso.position.y = hip; this.torso.rotation.x = -(.22 + this.c * .85); this.head.rotation.x = .1 + this.c * .62;
    this.torso.rotation.z = this.l * .1; this.body.rotation.z = -this.l * .5;
    this.arms.forEach((m, i) => {
      const d = i ? 1 : -1, t = p.arms && p.arms[i ? 'R' : 'L']; let A = d * .4, B = d * .25, F = .75;
      if (p.up) { A = d * 2.7; B = d * 2.8; F = 0; } else if (p.brake > .3) { A = d * 1.45; B = d * 1.5; F = 0; } else if (t) { [A, B] = t; F = .55 * Math.max(0, Math.cos(A)); }
      if (p.tuck > .5 && !p.up && p.brake < .3) { A = d * .25; B = -d * .1; F = 1.1; }
      const turn = (v, w) => v + Math.atan2(Math.sin(w - v), Math.cos(w - v)) * k; m.a = turn(m.a, A); m.b = turn(m.b, B); m.f += (F - m.f) * k;
      m.sh.rotation.set(m.f, 0, m.a); m.el.rotation.set(m.f * .5, 0, m.b - m.a);
    });
  }
}

const COLS = 45, ROWS = 118, STEP = 2.5, BACK = 8;
export class World {
  constructor(canvas) {
    const R = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    const S = this.scene = new T.Scene(); S.fog = new T.Fog(0xffffff, 40, 260);
    this.cam = new T.PerspectiveCamera(62, 1, .1, 1500); this.th = { ...THEMES[0] }; for (const k of ['sky', 'low', 'snow', 'shade', 'sun', 'peak']) this.th[k] = THEMES[0][k].clone();
    this.hemi = new T.HemisphereLight(0xffffff, 0x88aadd, 1.5); this.sun = new T.DirectionalLight(0xffffff, 2.5); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -30, right: 30, top: 45, bottom: -30, near: 1, far: 160 }); sc.bias = -.0006; sc.normalBias = .05; S.add(this.hemi, this.sun, this.sun.target);

    this.far = new T.Group(); S.add(this.far);
    this.skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C('#fff') }, b: { value: C('#fff') }, n: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 a,b;uniform float n;void main(){vec3 d=normalize(p);float h=d.y+.16;vec3 c=mix(b,a,smoothstep(.02,.5,h));
        float s=dot(d,normalize(vec3(.42,.13,-1.)));c=mix(c,mix(vec3(1.,.86,.55),vec3(1.),n),smoothstep(.9962,.9968,s)*(1.-n*.15));c+=(1.-n*.7)*.22*pow(max(s,0.),24.);
        vec3 g=floor(d*170.);float r=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5);c+=n*step(.9975,r)*smoothstep(.05,.3,h);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` });
    const dome = new T.Mesh(new T.SphereGeometry(1200, 32, 20), this.skyM); dome.renderOrder = -2; this.far.add(dome);
    /* two rows of peaks with snow caps, cut from flat colour like a print */
    this.peaks = [0, 1].map(k => {
      const parts = []; for (let i = 0; i < 17; i++) {
        const a = -1.7 + i * .215 + hash(i, k) * .1, r = k ? 800 : 1050, h = (k ? 150 : 270) * (.6 + hash(i, k, 2) * .8), w = h * (.85 + hash(i, k, 4) * .3), x = Math.sin(a) * r, z = -Math.cos(a) * r;
        const seg = 5 + (i % 3), y = -190 + h / 2; parts.push([new T.ConeGeometry(w, h, seg), '#ffffff', at(x, y, z, 0, i)]);
        if (!k) { const c = .36; parts.push([new T.ConeGeometry(w * c * 1.03, h * c, seg), '#fffffe', at(x, y + h * (1 - c) / 2 + 2, z, 0, i)]); }
      }
      const g = join(parts), c = g.attributes.color, cap = new Float32Array(c.count); for (let i = 0; i < c.count; i++) cap[i] = c.getZ(i) < .9999 ? 1 : 0; g.setAttribute('cap', new T.BufferAttribute(cap, 1));
      const m = new T.ShaderMaterial({ fog: false, uniforms: { p: { value: C('#fff') }, s: { value: C('#fff') }, l: { value: C('#fff') }, f: { value: k ? .32 : .5 } },
        vertexShader: 'attribute float cap;varying float c,y;varying vec3 n;void main(){c=cap;n=normal;y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying float c,y;varying vec3 n;uniform vec3 p,s,l;uniform float f;void main(){float d=step(.0,dot(normalize(n),normalize(vec3(.8,.2,.4))));vec3 k=mix(p*(.72+.28*d),mix(p,s,.55+.45*d),c);gl_FragColor=vec4(mix(k,l,clamp(f+(.0-y)/260.,f*.6,1.)),1.);
        #include <colorspace_fragment>
        }` });
      const o = new T.Mesh(g, m); o.renderOrder = -1; this.far.add(o); return o;
    });

    /* snow */
    const g = this.ground = new T.BufferGeometry(), n = COLS * ROWS, ix = [];
    this.gp = new Float32Array(n * 3); this.gn = new Float32Array(n * 3); this.ge = new Float32Array(n * 3);
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c; ix.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS); }
    g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(this.gp, 3)); g.setAttribute('normal', new T.BufferAttribute(this.gn, 3)); g.setAttribute('edge', new T.BufferAttribute(this.ge, 3));
    this.gm = new T.MeshLambertMaterial({ color: '#fff' }); this.gu = { shade: { value: C('#7fa9dc') } };
    this.gm.onBeforeCompile = s => {
      s.uniforms.shade = this.gu.shade;
      s.vertexShader = 'attribute vec3 edge;varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=edge;');
      s.fragmentShader = 'varying vec3 vE;uniform vec3 shade;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float dist=length(vViewPosition),near=1.-smoothstep(18.,60.,dist),on=1.-smoothstep(-.25,.15,vE.x);
        float cord=smoothstep(.25,.75,abs(fract(vE.y*2.2)-.5)*2.);
        float band=step(.5,fract(vE.y/7.2+.25));
        diffuseColor.rgb=mix(diffuseColor.rgb,shade,on*(cord*.2*near+.07*band+.05)+(1.-on)*.05);
        diffuseColor.rgb=mix(diffuseColor.rgb,shade,smoothstep(.35,0.,abs(vE.x))*.45);
        vec2 q=floor(vec2(vE.y,vE.z)*34.);diffuseColor.rgb+=step(.993,hh(q))*near*.3;`);
    };
    this.gmesh = new T.Mesh(g, this.gm); this.gmesh.frustumCulled = false; this.gmesh.receiveShadow = true; S.add(this.gmesh);
    this.off = Array.from({ length: COLS }, (_, i) => { const u = i / (COLS - 1) * 2 - 1; return Math.sign(u) * (Math.abs(u) * 14 + Math.pow(Math.abs(u), 3.2) * 62); });

    const mx = { tree: 160, pine: 420, rock: 120, snowman: 100, log: 160, flagR: 60, flagB: 60, coin: 260, ramp: 20 };
    this.pool = Object.fromEntries(Object.entries(mx).map(([k, v]) => [k, new Pool(S, GEO[k === 'pine' ? 'tree' : k](), v, k === 'coin')]));
    this.skier = new Skier(S);

    /* flying snow: spray from the skis, and snowfall */
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const q = dot.getContext('2d'), gr = q.createRadialGradient(16, 16, 2, 16, 16, 15); gr.addColorStop(0, '#fff'); gr.addColorStop(.55, '#ffffffcc'); gr.addColorStop(1, '#fff0'); q.fillStyle = gr; q.fillRect(0, 0, 32, 32);
    const dt = new T.CanvasTexture(dot), pts = (n, size, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3)); const p = new T.Points(g, new T.PointsMaterial({ map: dt, size, transparent: true, opacity: op, depthWrite: false })); p.frustumCulled = false; S.add(p); return p; };
    this.spray = pts(320, .42, .85); this.sv = Array.from({ length: 320 }, () => ({ l: 0, x: 0, y: 0, z: 0 })); this.si = 0;
    this.flakes = pts(900, .13, .9); this.fo = Float32Array.from({ length: 2700 }, () => Math.random());

    /* ski tracks */
    const tn = this.TN = 150, tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(tn * 2 * 4 * 3), 3)); const ti = []; for (let i = 0; i < tn * 2; i++) { const v = i * 4; ti.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } tg.setIndex(ti);
    this.tm = new T.MeshBasicMaterial({ color: '#7fa9dc', transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }); this.track = new T.Mesh(tg, this.tm); this.track.frustumCulled = false; S.add(this.track);

    /* finish arch */
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 128; const b = bc.getContext('2d'); b.fillStyle = '#d8262c'; b.fillRect(0, 0, 1024, 128); b.fillStyle = '#fff6e6'; b.font = '800 104px "Barlow Condensed",sans-serif'; b.textAlign = 'center'; b.fillText('FINISH', 512, 101);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { b.fillStyle = '#16244f'; b.fillRect(i < 8 ? i * 32 : 768 + (i - 8) * 32, j * 32, 32, 32); }
    const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; this.arch = new T.Group(); this.arch.visible = false; S.add(this.arch);
    this.arch.add(new T.Mesh(box(1, 2.6, .3), new T.MeshLambertMaterial({ map: bt }))); for (const d of [-1, 1]) this.arch.add(new T.Mesh(cyl(.3, .4, 9, 8), new T.MeshLambertMaterial({ color: '#16244f' })));
    this.setTheme(0, 1); this.size();
  }

  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  setTheme(i, k) {
    const a = this.th, b = THEMES[i]; for (const c of ['sky', 'low', 'snow', 'shade', 'sun', 'peak']) a[c].lerp(b[c], k); for (const c of ['si', 'hi', 'far', 'fall']) a[c] = mix(a[c], b[c], k); this.night = mix(this.night || 0, i === 4 ? 1 : 0, k);
    this.scene.fog.color.copy(a.low).lerp(a.snow, .35); this.scene.fog.near = a.far * .28; this.scene.fog.far = a.far; const u = this.skyM.uniforms; u.a.value.copy(a.sky); u.b.value.copy(a.low); u.n.value = this.night;
    this.hemi.color.copy(a.snow); this.hemi.groundColor.copy(a.shade); this.hemi.intensity = a.hi; this.sun.color.copy(a.sun); this.sun.intensity = a.si; this.gm.color.copy(a.snow); this.gu.shade.value.copy(a.shade); this.tm.color.copy(a.shade);
    for (const p of this.peaks) { const v = p.material.uniforms; v.p.value.copy(a.peak); v.s.value.copy(a.snow); v.l.value.copy(this.scene.fog.color); }
  }

  /* start a new run on this course */
  load(course) {
    this.course = course; for (const p of Object.values(this.pool)) p.clear(); this.items = []; this.scen = []; this.row = null; this.forestAt = -4; this.lastTrack = null; this.track.geometry.attributes.position.array.fill(0); this.track.geometry.attributes.position.needsUpdate = true; this.ti = 0;
    this.setTheme(course.theme(0), 1); this.camP = null;
    const L = course.level; this.arch.visible = !!L; if (L) { const s = L.len, w = course.hw(s) + 1; this.arch.position.set(course.cx(s), course.y(course.cx(s), s), -s); this.arch.children[0].scale.x = w * 2; this.arch.children[0].position.y = 7.6; this.arch.children[1].position.set(-w, 4, 0); this.arch.children[2].position.set(w, 4, 0); }
    this.stream(0);
  }
  stream(s) {
    const c = this.course, P = this.pool;
    for (const o of c.fill(s + 270)) {
      const y = c.y(o.x, o.s), z = -o.s; o.y = y;
      if (o.t === 'gate') { const k = P[o.red ? 'flagR' : 'flagB']; o.p = [[k, k.add(o.x - o.w, c.y(o.x - o.w, o.s), z)], [k, k.add(o.x + o.w, c.y(o.x + o.w, o.s), z)]]; }
      else if (o.t === 'log') { o.p = []; const n = Math.ceil(o.w * 2 / 3); for (let i = 0; i < n; i++) { const x = o.x - o.w + (i + .5) * o.w * 2 / n; o.p.push([P.log, P.log.add(x, c.y(x, o.s) - .05, z, (hash(i, o.s) - .5) * .12)]); } }
      else if (o.t === 'ramp') o.p = [[P.ramp, P.ramp.add(o.x, y - .12, z)]];
      else if (o.t === 'coin') o.p = [[P.coin, P.coin.add(o.x, y + .8 + (o.h || 0), z)]];
      else o.p = [[P[o.t], P[o.t].add(o.x, y - .12, z, o.t === 'snowman' ? (hash(o.s) - .5) : hash(o.s) * 6, o.z || 1)]];
      this.items.push(o);
    }
    while (this.forestAt * 6 < s + 270) for (const o of c.forest(this.forestAt++)) { o.p = [[P.pine, P.pine.add(o.x, c.y(o.x, o.s) - .3, -o.s, hash(o.s) * 6, o.z)]]; this.scen.push(o); }
    for (const list of [this.items, this.scen]) while (list.length && list[0].s < s - 16) this.hide(list.shift());
    const row = Math.floor(s / STEP); if (row === this.row) return; this.row = row;
    const { gp, gn, ge, off } = this, s0 = row * STEP, y0 = c.y(0, s0); this.gmesh.position.set(0, y0, -s0); let i = 0;
    for (let r = 0; r < ROWS; r++) { const ss = s0 + (r - BACK) * STEP, cx = c.cx(ss), hw = c.hw(ss);
      for (let k = 0; k < COLS; k++, i += 3) { const x = cx + off[k], h = c.y(x, ss), dx = (c.y(x + .5, ss) - c.y(x - .5, ss)), dz = -(c.y(x, ss + .5) - c.y(x, ss - .5)), l = 1 / Math.hypot(dx, 1, dz);
        gp[i] = x; gp[i + 1] = h - y0; gp[i + 2] = -(r - BACK) * STEP; gn[i] = -dx * l; gn[i + 1] = l; gn[i + 2] = -dz * l; ge[i] = Math.abs(off[k]) - hw; ge[i + 1] = off[k]; ge[i + 2] = ss; } }
    for (const k of ['position', 'normal', 'edge']) this.ground.attributes[k].needsUpdate = true;
  }
  hide(o) { for (const [p, i] of o.p || []) p.drop(i); o.p = null; }

  puff(x, y, z, vx, vy, vz, n, spread = 1) { const a = this.spray.geometry.attributes.position.array; while (n-- > 0) { const i = this.si = (this.si + 1) % 320, v = this.sv[i], r = () => (Math.random() - .5) * spread; a[i * 3] = x + r() * .4; a[i * 3 + 1] = y; a[i * 3 + 2] = z + r() * .4; v.x = vx + r() * 3; v.y = vy + Math.random() * 1.6 * spread; v.z = vz + r() * 3; v.l = .4 + Math.random() * .5; } }

  /* p: the state of the player */
  draw(p, dt, time, still) {
    const c = this.course, S = this.skier.g, z = -p.s, gy = c.y(p.x, p.s), y = gy + p.h;
    this.setTheme(c.theme(p.s), 1 - Math.exp(-dt * .9)); this.stream(p.s);
    const pit = Math.atan2(c.y(p.x, p.s + 1) - c.y(p.x, p.s - 1), 2);
    S.position.set(p.x, y, z); S.rotation.set(p.h > .05 ? pit * .4 : pit, -p.head, 0, 'YXZ'); this.skier.pose({ ...p, air: p.h > .05 }, dt);
    this.skier.body.rotation.x = p.fall > 0 ? -Math.min(1, (1.3 - p.fall) * 4) * Math.min(1, p.fall * 2.5) * 1.25 : 0; S.visible = !(p.safe > 0 && p.fall <= 0 && Math.sin(time * 24) > .4);

    for (const o of this.items) if (o.t === 'coin' && o.p && o.s < p.s + 90) { const [k, i] = o.p[0]; k.set(i, o.x, o.y + .8 + (o.h || 0) + Math.sin(time * 3 + o.s) * .1, -o.s, time * 2.4 + o.s, 1); }

    if (p.h <= .05 && p.v > 1) {
      if (!this.lastTrack || Math.hypot(p.x - this.lastTrack.x, p.s - this.lastTrack.s) > .9) {
        const L = this.lastTrack, a = this.track.geometry.attributes.position, ch = Math.cos(p.head), sh = Math.sin(p.head), pt = (o, w) => { const x = o.x + ch * w, s = o.s - sh * w; return [x, c.y(x, s) + .035, -s]; };
        if (L && Math.hypot(p.x - L.x, p.s - L.s) < 4) for (const w of [-.17, .17]) { a.array.set([...pt(L, w - .06), ...pt(L, w + .06), ...pt(p, w - .06), ...pt(p, w + .06)], this.ti * 12); this.ti = (this.ti + 1) % (this.TN * 2); a.needsUpdate = true; }
        this.lastTrack = { x: p.x, s: p.s };
      }
      const e = Math.abs(p.lean) * p.v / 22 + p.brake * p.v / 14 + (p.off ? .5 : 0); if (dt && Math.random() < e * 2) this.puff(p.x - Math.sign(p.lean || 1) * .3, gy + .1, z + .6, -p.lean * 4, 1.2, -p.v * .5, Math.ceil(e * 3));
    } else this.lastTrack = null;
    const a = this.spray.geometry.attributes.position; for (let i = 0; i < 320; i++) { const v = this.sv[i]; if (v.l <= 0) continue; v.l -= dt; v.y -= 7 * dt; a.array[i * 3] += v.x * dt; a.array[i * 3 + 1] += v.y * dt; a.array[i * 3 + 2] += v.z * dt; if (v.l <= 0) a.array[i * 3 + 1] = -99999; } a.needsUpdate = true;

    /* camera */
    const wide = clamp(1.5 / this.cam.aspect, 1, 2), hx = Math.sin(p.head * .35); const want = p.view === 'menu' ? [p.x - .6, y + 1.7, z + 4.6] : [p.x - hx * 6 , gy + p.h * .55 + 3.7 + (wide - 1) * 1.5, z + 6.8 * (1 + (wide - 1) * .4)];
    this.camP ||= want; const kx = 1 - Math.exp(-dt * 7); this.camP[0] += (want[0] - this.camP[0]) * kx; this.camP[1] += (want[1] - this.camP[1]) * (1 - Math.exp(-dt * 12)); this.camP[2] = want[2];
    this.cam.position.set(...this.camP); const f = 58 + clamp(p.v, 0, 45) * .5; this.cam.fov += (f - this.cam.fov) * (1 - Math.exp(-dt * 3)); this.cam.updateProjectionMatrix();
    if (p.view === 'menu') this.cam.lookAt(p.x - (this.cam.aspect > 1 ? 1.5 : 0), y + (this.cam.aspect > 1 ? 1.15 : 2.2), z - 1); else { const s = p.s + 12, x = mix(p.x, c.cx(s), .3); this.cam.lookAt(x, c.y(x, s) + 1.2 + p.h * .3, -s); }
    if (p.shake > 0 && !still) this.cam.position.x += (Math.random() - .5) * p.shake * .25, this.cam.position.y += (Math.random() - .5) * p.shake * .25;
    this.far.position.set(this.cam.position.x, this.cam.position.y - 20, this.cam.position.z);
    this.sun.position.set(p.x + 34, y + 46, z - 42); this.sun.target.position.set(p.x, y - 3, z - 10);

    const q = this.flakes.geometry.attributes.position, o = this.fo, cp = this.cam.position, n = Math.round(900 * this.th.fall); this.flakes.geometry.setDrawRange(0, n);
    const w = (v, m) => ((v % m) + m) % m; for (let i = 0; i < n; i++) { const j = i * 3; q.array[j] = cp.x - 18 + w(o[j] * 36 - cp.x + time * 1.2, 36); q.array[j + 1] = cp.y - 9 + w(o[j + 1] * 18 - cp.y - time * (2 + o[j]), 18); q.array[j + 2] = cp.z - 32 + w(o[j + 2] * 34 - cp.z, 34); } q.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
}
