/* Everything you see on the mountain (three.js): light, sky, snow, forest, skier */
import * as T from '../vendor/three.module.min.js';
import { hash } from './course.js';
import { mix, clamp, C, noise, fbm, at, cyl, ball, join, branchTexture, treeGeo, trunkGeo, GEO, rangeGeo, deerParts, snowball, powerGeo, canvasTex } from './shapes.js';
import { Crossings } from './crossings.js';

/* one time of day per stage. el = height of the sun in degrees, amb = light from the sky, cl = clouds */
const THEMES = [
  { sky: '#1d56a8', low: '#b9d5ee', sun: '#fff1dc', glow: '#fff0d2', si: 3.5, el: 27, amb: .82, far: 400, cl: .42, fall: .12 },
  { sky: '#3a66a5', low: '#f6cf9f', sun: '#ffc078', glow: '#ffb35c', si: 3.9, el: 15, amb: .72, far: 390, cl: .5, fall: .06 },
  { sky: '#39427f', low: '#f0a494', sun: '#ff9a72', glow: '#ff8458', si: 3.5, el: 12, amb: .78, far: 370, cl: .6, fall: .1 },
  { sky: '#8c9cab', low: '#c9d3da', sun: '#eef3f8', glow: '#dfe6ec', si: .75, el: 38, amb: 1.25, far: 165, cl: 1, fall: 1 },
  { sky: '#050c22', low: '#27426c', sun: '#a9c4ff', glow: '#7f9fdc', si: 1.5, el: 30, amb: .62, far: 300, cl: .3, fall: .2 },
].map(t => ({ ...t, ...Object.fromEntries(['sky', 'low', 'sun', 'glow'].map(k => [k, C(t[k])])) }));
const HUES = ['sky', 'low', 'sun', 'glow'], NUMS = ['si', 'el', 'amb', 'far', 'cl', 'fall'], TREES = 3, NEAR = 100, SPRAY = 700;

class Pool {
  constructor(scene, geo, mat, max, shadow = true) {
    this.m = new T.InstancedMesh(geo, mat, max); this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.receiveShadow = shadow; this.free = []; this.o = new T.Object3D(); this.clear(); scene.add(this.m);
  }
  clear() { const n = this.m.instanceMatrix.count; this.free = Array.from({ length: n }, (_, i) => n - 1 - i); this.m.count = 0; }
  add(x, y, z, ry = 0, s = 1, rz = 0) { const i = this.free.pop(); if (i === undefined) return -1; this.set(i, x, y, z, ry, s, rz); if (i >= this.m.count) this.m.count = i + 1; return i; }
  set(i, x, y, z, ry, s, rz = 0) { const o = this.o; o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(s); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); this.m.instanceMatrix.needsUpdate = true; }
  drop(i) { if (i < 0) return; this.set(i, 0, -9999, 0, 0, 0); this.free.push(i); }
}

/* the skier copies the player: lean, crouch and both arms */
class Skier {
  constructor(scene) {
    /* soft creases for the clothes */
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), im = q.createImageData(128, 128); for (let i = 0; i < 16384; i++) { const x = i % 128, y = i >> 7, v = 255 * clamp(Math.abs(fbm(x / 26, y / 11, 2, 3) - .43) * 3.2 + noise(x / 2, y / 2) * .12, 0, 1); im.data.set([v, v, v, 255], i * 4); } q.putImageData(im, 0, 0);
    const folds = new T.CanvasTexture(c); folds.wrapS = folds.wrapT = T.MirroredRepeatWrapping;
    const mat = (color, roughness = .72, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o }), cloth = (color, b = 1.6) => mat(color, .78, { bumpMap: folds, bumpScale: b });
    const red = cloth('#b8161f'), navy = cloth('#1a2136'), white = cloth('#e9e6df', 1), shell = mat('#f1f1ef', .28), dark = mat('#14161c', .5), ski = mat('#e0a010', .32), lens = mat('#c9621a', .12, { metalness: .85 }), alu = mat('#b9bec6', .3, { metalness: .9 });
    const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const grp = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
    /* a limb or torso turned on a lathe: [radius, height] from bottom to top */
    const turn = (pts, n = 28) => { const s = new T.SplineCurve(pts.map(a => new T.Vector2(...a))).getPoints(26); for (const v of s) v.x = Math.max(0, v.x); return new T.LatheGeometry(s, n); };
    const skiGeo = () => { const n = 40, P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, z = .78 - t * 1.86, w = .052 + .017 * Math.pow(Math.abs(t - .5) * 2, 2), e = t > .93 ? Math.sqrt(Math.max(0, 1 - ((t - .93) / .07) ** 2)) : t < .03 ? .7 + t * 10 : 1, y = t > .84 ? ((t - .84) / .16) ** 2 * .17 : 0; for (const [sx, h] of [[-1, 0], [-1, .02], [1, .02], [1, 0]]) P.push(sx * w * e, y + h, z); if (i < n) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); } } let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
    this.g = new T.Group(); scene.add(this.g); this.body = grp(this.g, 0, 0, 0);
    this.legs = [-1, 1].map(d => {
      const hip = grp(this.body, d * .115, .9, 0); mesh(turn([[0, -.51], [.07, -.5], [.082, -.42], [.1, -.22], [.118, -.04], [.1, .06], [0, .1]]), navy, hip);
      const knee = grp(hip, 0, -.45, 0); mesh(turn([[0, -.43], [.088, -.42], [.092, -.34], [.082, -.16], [.084, -.02], [.07, .05], [0, .075]]), navy, knee);
      const foot = grp(knee, 0, -.42, 0); mesh(turn([[0, -.07], [.075, -.06], [.078, .06], [.086, .14], [.08, .17], [0, .172]]), shell, foot, 0, -.01, .02); mesh(new T.CapsuleGeometry(.062, .17, 8, 18), shell, foot, 0, -.045, -.06).rotation.x = Math.PI / 2; for (const y of [.03, .1]) mesh(cyl(.09, .09, .016, 24), dark, foot, 0, y, .015); mesh(new T.BoxGeometry(.075, .035, .36), dark, foot, 0, -.105, -.02); mesh(skiGeo(), ski, foot, 0, -.142, -.06);
      return { hip, knee, foot };
    });
    this.torso = grp(this.body, 0, .9, 0);
    mesh(turn([[0, -.1], [.15, -.09], [.178, 0], [.172, .1], [.166, .19], [.192, .34], [.212, .46], [.19, .555], [.11, .62], [.075, .65], [0, .66]]), red, this.torso).scale.z = .7; mesh(turn([[0, -.17], [.12, -.165], [.168, -.08], [.172, .02], [0, .04]]), navy, this.torso).scale.z = .78; mesh(turn([[0, -.03], [.187, -.03], [.187, .012], [0, .014]]), dark, this.torso, 0, .005).scale.z = .72;
    /* race bib with a number */
    const bib = document.createElement('canvas'); bib.width = bib.height = 256; const b = bib.getContext('2d'); b.fillStyle = '#f4f2ec'; b.fillRect(0, 0, 256, 256); b.fillStyle = '#b8161f'; b.fillRect(0, 0, 256, 30); b.fillStyle = '#1a2136'; b.font = '800 190px "Barlow Condensed","Arial Narrow",sans-serif'; b.textAlign = 'center'; b.fillText('7', 128, 214);
    const bt = new T.CanvasTexture(bib); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 4; const bg = new T.CylinderGeometry(.218, .186, .27, 24, 1, true, -.62, 1.24); mesh(bg, mat('#ffffff', .8, { map: bt, side: T.DoubleSide }), this.torso, 0, .345).scale.z = .725;
    this.head = grp(this.torso, 0, .66, 0); mesh(cyl(.066, .078, .14, 20), dark, this.head, 0, .0); mesh(ball(.105, 24), mat('#c98f6d', .6), this.head, 0, .135, -.03).scale.y = 1.15;
    mesh(new T.SphereGeometry(.15, 36, 24, 0, Math.PI * 2, 0, 1.95), shell, this.head, 0, .17, .008).scale.set(.94, 1.02, 1.1); mesh(new T.TorusGeometry(.137, .014, 10, 36), dark, this.head, 0, .122, .008).rotation.x = Math.PI / 2; mesh(new T.CapsuleGeometry(.014, .2, 4, 10), red, this.head, 0, .322, .01).rotation.x = Math.PI / 2;
    mesh(new T.SphereGeometry(.116, 28, 14, Math.PI * 1.12, Math.PI * .76, 1.05, .72), lens, this.head, 0, .15, -.055).scale.set(1.02, 1, .98); mesh(cyl(.147, .147, .03, 32), dark, this.head, 0, .17, .008).scale.z = 1.1;
    this.arms = [-1, 1].map(d => {
      const sh = grp(this.torso, d * .205, .53, 0); mesh(turn([[0, -.36], [.06, -.35], [.066, -.27], [.074, -.12], [.08, -.01], [.062, .045], [0, .062]]), red, sh);
      const el = grp(sh, 0, -.31, 0); mesh(turn([[0, -.29], [.052, -.285], [.056, -.22], [.064, -.08], [.066, .01], [0, .065]]), red, el); mesh(cyl(.058, .062, .07, 20), dark, el, 0, -.27); const h = grp(el, 0, -.34, 0); mesh(new T.CapsuleGeometry(.047, .05, 8, 16), dark, h);
      const pole = grp(h, 0, 0, 0); mesh(cyl(.008, .006, 1.05, 10), alu, pole, 0, -.45); mesh(cyl(.016, .018, .14, 12), dark, pole, 0, .04); mesh(cyl(.045, .02, .018, 16), dark, pole, 0, -.89); pole.rotation.x = -1.1; return { sh, el, a: d * .35, b: d * .35, f: .7 };
    });
    this.c = 0; this.l = 0; this.g.scale.setScalar(1.12);
  }
  pose(p, dt) {
    const k = 1 - Math.exp(-dt * 14); this.c += ((p.air ? .25 : .16 + p.tuck * .84) - this.c) * k; this.l += (p.lean - this.l) * k;
    const a = .18 + this.c * .95, L = .87, hip = .06 + .1 + L * Math.cos(a) * .98;
    for (const [i, g] of this.legs.entries()) { const bend = a + (i ? 1 : -1) * this.l * .16; g.hip.position.y = hip; g.hip.rotation.x = bend; this.sp = (this.sp || 0) + ((p.air && p.brake > .4 ? .62 : 0) - (this.sp || 0)) * k * .5; g.hip.rotation.z = (i ? 1 : -1) * this.sp; g.knee.rotation.x = -2 * bend; g.foot.rotation.x = bend; }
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

const COLS = 65, STEP = 2.4, ROWS = 176, BACK = 9, SEE = 390;
const GLSL = `float hh(vec2 p){p=mod(p,2039.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3)*.08;}\n`;
export class World {
  constructor(canvas) {
    const R = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 1.5);
    const S = this.scene = new T.Scene(); S.fog = new T.Fog(0xffffff, 40, 260); this.cam = new T.PerspectiveCamera(62, 1, .15, 4200);
    this.th = { ...THEMES[0] }; for (const k of HUES) this.th[k] = THEMES[0][k].clone();
    this.dir = new T.Vector3(); this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -46, right: 46, top: 52, bottom: -40, near: 1, far: 260 }); sc.bias = -.0005; sc.normalBias = .06; S.add(this.sun, this.sun.target);

    /* sky: air colour, sun, drifting clouds, stars at night */
    this.far = new T.Group(); S.add(this.far); const sunU = this.dir;
    this.skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C('#fff') }, b: { value: C('#fff') }, g: { value: C('#fff') }, l: { value: sunU }, n: { value: 0 }, cl: { value: 0 }, t: { value: 0 }, env: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: GLSL + `varying vec3 p;uniform vec3 a,b,g,l;uniform float n,cl,t,env;void main(){vec3 d=normalize(p);float h=d.y,s=max(dot(d,normalize(l)),0.);
        vec3 c=mix(b,a,pow(smoothstep(-.02,.62,h),.62));c=mix(c,g,.55*pow(s,7.)*(1.-smoothstep(0.,.5,h))*(1.-n)*(1.-cl*.5));
        if(h>.01){vec2 q=d.xz/(h+.16)*1.25+vec2(t*.004,0.);float f=fb(q+fb(q*1.7)*.8)+.12*vn(q*9.);float k=smoothstep(.72-cl*.42,1.02-cl*.3,f)*smoothstep(.01,.16,h);float lit=clamp(.55+1.6*(f-fb(q+normalize(l).xz*.16+fb(q*1.7)*.8)),0.,1.);vec3 w=mix(mix(a,b,.62)*.86,mix(b,g,.55)*1.08+.05,lit);c=mix(c,w*(1.-n*.62),k*.86);}
        vec3 st=floor(d*260.);float r=fract(sin(dot(st,vec3(12.9,78.2,37.7)))*43758.5);c+=n*step(.9985,r)*fract(r*7919.)*smoothstep(.05,.3,h);
        if(env<.5){float open=1.-cl*cl*.95;c+=g*(pow(s,900.)*.9+pow(s,90.)*.28+pow(s,14.)*.12)*open*(1.-n*.55);c=mix(c,vec3(1.,.985,.94),smoothstep(.99965,.9998,s)*open);}
        else{vec3 snow=mix(b,vec3(.86,.87,.9),.6)*(.85-n*.55);c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*1.12,.42);c=mix(snow,c,smoothstep(-.12,.02,h));}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` });
    const dome = new T.Mesh(new T.SphereGeometry(3600, 48, 32), this.skyM); dome.renderOrder = -2; dome.frustumCulled = false; this.far.add(dome);
    this.pm = new T.PMREMGenerator(R); this.envS = new T.Scene(); this.envS.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), this.skyM));

    /* mountain range: snow on what is flat, rock on what is steep, blue air in between */
    this.rangeM = new T.ShaderMaterial({ fog: false, uniforms: { a: { value: C('#fff') }, b: { value: C('#fff') }, s: { value: C('#fff') }, l: { value: sunU }, i: { value: 1 }, hz: { value: 0 } },
      vertexShader: 'varying vec3 n,p;void main(){n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: GLSL + `varying vec3 n,p;uniform vec3 a,b,s,l;uniform float i,hz;void main(){vec3 L=normalize(l);vec2 q=p.xz*.021;float f=fb(q+p.y*.012),f2=fb(p.xz*.075+p.y*.05);
        vec3 N=normalize(n+vec3(fb(q*2.4)-.5,0.,fb(q*2.4+31.)-.5)*.75);float snow=smoothstep(.40,.62,N.y+(f-.5)*.55+(f2-.5)*.3+(p.y+60.)*.0005);
        vec3 rock=mix(vec3(.17,.165,.175),vec3(.36,.335,.32),f2)*(.65+.7*f);vec3 alb=mix(rock,vec3(.93,.95,1.),snow);
        float dl=max(dot(N,L),0.)*smoothstep(-.1,.25,dot(normalize(n),L));vec3 amb=mix(b,a,.45)*(.62+.38*N.y);vec3 c=alb*(s*dl*i*.36+amb*.72);c=c/(c*.18+.86);
        float d=length(p.xz),air=1.-exp(-d*(.00034+hz*.004));float mist=1.-smoothstep(-250.,40.+hz*500.,p.y);c=mix(c,mix(b,a,.18*(1.-hz)),clamp(air+mist*.75,0.,1.));gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` });
    const range = new T.Mesh(rangeGeo(), this.rangeM); range.renderOrder = -1; range.frustumCulled = false; this.far.add(range);

    /* snow you ski on: groomed ridges, wind texture, old tracks, glitter */
    const g = this.ground = new T.BufferGeometry(), n = COLS * ROWS, ix = [];
    this.gp = new Float32Array(n * 3); this.gn = new Float32Array(n * 3); this.ge = new Float32Array(n * 3);
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c; ix.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS); }
    g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(this.gp, 3)); g.setAttribute('normal', new T.BufferAttribute(this.gn, 3)); g.setAttribute('edge', new T.BufferAttribute(this.ge, 3));
    this.holes = { value: new Float32Array(8).fill(1e9) };
    const snow = opt => { const gm = new T.MeshStandardMaterial({ color: '#f3f6fb', roughness: .82 });
    gm.onBeforeCompile = s => {
      s.uniforms.holes = opt.main ? this.holes : { value: new Float32Array(8).fill(1e9) }; s.uniforms.uRock = { value: opt.rock || 0 }; s.uniforms.air = opt.air || { value: C('#fff') };
      s.vertexShader = 'attribute vec3 edge;attribute float dep;varying vec3 vE;varying float vX;varying float vD;varying vec3 vN2;varying float vY;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=edge;vX=position.x;vD=dep;vN2=normal;vY=position.y;');
      s.fragmentShader = 'varying vec3 vE;varying float vX;varying float vD;varying vec3 vN2;varying float vY;uniform float holes[8];uniform float uRock;uniform vec3 air;float rk;\n' + GLSL + `vec2 rw(vec2 p){p=mat2(.94,-.34,.34,.94)*p;return p+(vec2(fb(p*.3),fb(p*.3+19.))-.5)*1.5;}
        float hr(vec2 p){vec2 q=rw(p);float k=1.-abs(2.*vn(q*vec2(.34,.11)+5.)-1.);float m=vn(p*.13+40.);return fb(q*vec2(.3,.62))*2.1+fb(q*vec2(1.15,1.9))*mix(.75,.35,m)+fb(p*5.5)*.13-pow(k,14.)*.7;}
        float tr(float x,float s){float d=1e3;for(int i=0;i<3;i++){float k=float(i);float c=sin(s*.043+k*2.1)*5.5+sin(s*.017+k*4.)*4.+(k-1.)*2.;d=min(d,abs(abs(x-c)-.17));}return smoothstep(.09,.03,d);}
        float ht(vec2 q,float on,float nr,float md){float h=fb(q*vec2(.9,.6))*mix(.34,.05,on)+(fb(q*3.7)*mix(.09,.035,on))*md+vn(q*17.)*.012*nr;h+=on*nr*.008*sin(vE.y*26.)*(.4+.6*vn(q*vec2(.8,.12)));return h;}\n`
        + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        for(int i=0;i<4;i++)if(vE.z>holes[i*2]&&vE.z<holes[i*2+1])discard;
        float dist=length(vViewPosition),nr=1.-smoothstep(9.,34.,dist),md=1.-smoothstep(30.,120.,dist);vec2 q=vec2(vX,mod(vE.z,2000.));float on=1.-smoothstep(-.7,.5,vE.x+(vn(q*.7)-.5)*1.3);
        float tk=tr(vE.y,mod(vE.z,2000.))*on*(1.-smoothstep(25.,80.,dist));diffuseColor.rgb*=1.-tk*.1-.05*(1.-fb(q*.35))-on*nr*.045*(.5-.5*sin(vE.y*26.));
        rk=0.;if(uRock>.5){vec2 w=vec2(vX+vE.z*.7,vY);vec2 z=rw(w);float a=fb(z*.3),b=mix(fb(z*vec2(.35,1.25)),fb(z*vec2(1.3,.9)),.55),n=normalize(vN2).y;rk=smoothstep(.74,.5,n+(a-.5)*.5+(fb(w*1.7)-.5)*.35)*smoothstep(.05,.5,vD);
          float led=hr(w+vec2(0.,.5))-hr(w);float cap=smoothstep(-.26,-.42,led+(fb(w*.4+60.)-.42)*.7)*.94;cap=max(cap,smoothstep(.42,.6,n+(fb(w*1.3)-.5)*.5));vec3 rc=mix(vec3(.12,.12,.13),vec3(.40,.38,.37),clamp((b-.28)*1.7+(a-.5)*.5,0.,1.));rc=mix(rc,vec3(.33,.25,.19),smoothstep(.5,.7,fb(w*.17+4.))*.45);rc*=.55+.85*fb(w*3.1);rc*=1.-.65*pow(1.-abs(2.*vn(z*vec2(.34,.11)+5.)-1.),14.);rc=mix(rc,vec3(.62,.70,.78),smoothstep(.6,.78,fb(vec2(w.x*.9,w.y*.1)+31.))*smoothstep(.3,2.5,vD)*.55);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(rc,vec3(.9,.94,1.),cap),rk);rk*=1.-cap;}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.9,rk);')
        .replace('#include <fog_fragment>', `if(uRock>.5)gl_FragColor.rgb=mix(gl_FragColor.rgb,pow(air,vec3(.4545)),smoothstep(5.,42.,vD)*.62);
        #include <fog_fragment>`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(dist<150.){float e=mix(.035,.3,smoothstep(8.,70.,dist));float h0=ht(q,on,nr,md),hx=ht(q+vec2(e,0.),on,nr,md),hz=ht(q+vec2(0.,e),on,nr,md);vec2 gr=vec2(hx-h0,hz-h0)/e;if(rk>.01){vec2 w=vec2(vX+vE.z*.7,vY);float k=mix(.05,.25,smoothstep(8.,70.,dist)),r0=hr(w);vec2 g2=vec2(hr(w+vec2(k,0.))-r0,hr(w+vec2(0.,k))-r0)/k;normal=normalize(normal-(viewMatrix*vec4(g2.x,g2.y,0.,0.)).xyz*.6*rk);}gr*=1.-rk;gr.x+=(1.-rk)*on*nr*.17*cos(vE.y*26.)*(.5+.5*vn(q*vec2(.8,.12)));gr*=1.-.55*smoothstep(60.,260.,dist);normal=normalize(normal-(viewMatrix*vec4(gr.x,0.,-gr.y,0.)).xyz);}`)
        .replace('#include <opaque_fragment>', `vec2 gq=floor(q*46.);float gl=step(.9965,hh(gq+floor(vec2(vViewPosition.x*3.,vViewPosition.y*3.))));outgoingLight+=gl*nr*directLight.color*.35;
        #include <opaque_fragment>`);
      if (!/directLight/.test(s.fragmentShader)) s.fragmentShader = s.fragmentShader.replace('directLight.color', 'vec3(1.)');
    }; return gm; }; this.gm = snow({ main: 1 }); this.cross = new Crossings(S, snow, GLSL);
    this.gmesh = new T.Mesh(g, this.gm); this.gmesh.frustumCulled = false; this.gmesh.receiveShadow = true; S.add(this.gmesh);
    this.off = Array.from({ length: COLS }, (_, i) => { const u = i / (COLS - 1) * 2 - 1; return Math.sign(u) * (Math.abs(u) * 17 + Math.pow(Math.abs(u), 3) * 95); });

    /* forest: full trees close by, and pictures of the same trees further away */
    const leaf = new T.MeshStandardMaterial({ map: branchTexture(), vertexColors: true, alphaTest: .42, side: T.DoubleSide, roughness: .9 }), std = o => new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o });
    leaf.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
    const bark = std(), shot = this.shot = new T.WebGLRenderTarget(768, 768, { type: T.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 }); this.shotS = new T.Scene(); this.shotL = new T.DirectionalLight(); this.shotS.add(this.shotL, this.shotL.target); this.shotC = new T.OrthographicCamera(-4.8, 4.8, 5.7, 0, .1, 60); this.shotC.position.z = 20;
    this.pool = {}; const picM = new T.MeshBasicMaterial({ map: shot.texture, alphaTest: .45 });
    for (let k = 0; k < TREES; k++) {
      const tg = treeGeo(k + 3), kg = trunkGeo(); this.pool['leaf' + k] = new Pool(S, tg, leaf, 110); this.pool['bark' + k] = new Pool(S, kg, bark, 110);
      for (const [a, m] of [[tg, leaf], [kg, bark]]) { const o = new T.Mesh(a, m); o.position.x = (k - 1) * 3.2; this.shotS.add(o); }
      const pg = new T.PlaneGeometry(3.2, 5.7).translate(0, 2.85, 0), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 3); this.pool['pic' + k] = new Pool(S, pg, picM, 620, false);
    }
    const kinds = { rock: [std(), 150], snowman: [std({ roughness: .75 }), 120], log: [std(), 220], flagR: [std({ roughness: .55 }), 80], flagB: [std({ roughness: .55 }), 80], coin: [std({ metalness: .75, roughness: .25, emissive: '#c26a00', emissiveIntensity: .55 }), 340], ramp: [std(), 26] };
    for (const [k, [m, max]] of Object.entries(kinds)) this.pool[k] = new Pool(S, GEO[k](), m, max);
    this.skier = new Skier(S); this.animals(S, std);

    /* flying snow: spray from the skis, and snowfall */
    const dot = document.createElement('canvas'); dot.width = dot.height = 64; const q = dot.getContext('2d'), gr = q.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, '#ffffffa0'); gr.addColorStop(1, '#fff0'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    const dt = new T.CanvasTexture(dot), pts = (n, size, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3)); const p = new T.Points(g, new T.PointsMaterial({ map: dt, size, transparent: true, opacity: op, depthWrite: false })); p.frustumCulled = false; S.add(p); return p; };
    this.spray = pts(SPRAY, .5, .5); this.sv = Array.from({ length: SPRAY }, () => ({ l: 0, x: 0, y: 0, z: 0 })); this.si = 0;
    this.flakes = pts(1400, .1, .85); this.fo = Float32Array.from({ length: 4200 }, () => Math.random());

    /* ski tracks */
    const tn = this.TN = 150, tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(tn * 2 * 4 * 3), 3)); const ti = []; for (let i = 0; i < tn * 2; i++) { const v = i * 4; ti.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } tg.setIndex(ti);
    this.tm = new T.MeshBasicMaterial({ color: '#5f7fae', transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }); this.track = new T.Mesh(tg, this.tm); this.track.frustumCulled = false; S.add(this.track);

    /* finish: an inflated arch like at a real race */
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 160; const b = bc.getContext('2d'); b.fillStyle = '#f4f2ec'; b.fillRect(0, 0, 1024, 160); b.fillStyle = '#1a2136'; b.font = '800 132px "Barlow Condensed","Arial Narrow",sans-serif'; b.textAlign = 'center'; b.fillText('FINISH', 512, 127); for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) b.fillRect(i < 10 ? i * 26 : 764 + (i - 10) * 26, j * 40, 26, 40);
    const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8; this.arch = new T.Group(); this.arch.visible = false; S.add(this.arch); this.archM = new T.MeshStandardMaterial({ color: '#b8161f', roughness: .38 });
    this.arch.add(new T.Mesh(new T.BufferGeometry(), this.archM), new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ map: bt, roughness: .7, side: T.DoubleSide }))); this.arch.children[0].castShadow = true;
    this.setTheme(0, 1); this.size();
  }

  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  setTheme(i, k) {
    const a = this.th, b = THEMES[i]; for (const c of HUES) a[c].lerp(b[c], k); for (const c of NUMS) a[c] = mix(a[c], b[c], k); this.night = mix(this.night || 0, i === 4 ? 1 : 0, k);
    const e = a.el * Math.PI / 180, storm = clamp((a.fall - .3) / .7, 0, 1); this.dir.set(Math.sin(.74) * Math.cos(e), Math.sin(e), -Math.cos(.74) * Math.cos(e));
    const f = this.scene.fog; f.color.copy(a.low); f.near = a.far * mix(.22, .04, storm); f.far = a.far; const u = this.skyM.uniforms; u.a.value.copy(a.sky); u.b.value.copy(a.low); u.g.value.copy(a.glow); u.n.value = this.night; u.cl.value = a.cl;
    this.sun.color.copy(a.sun); this.sun.intensity = a.si; this.scene.environmentIntensity = a.amb; const v = this.rangeM.uniforms; v.a.value.copy(a.sky); v.b.value.copy(a.low); v.s.value.copy(a.sun); v.i.value = a.si; v.hz.value = storm; this.tm.color.copy(a.sky).lerp(a.low, .45); this.spray.material.color.copy(a.low).lerp(C('#fff'), .6 - this.night * .3); this.flakes.material.color.copy(this.spray.material.color);
    this.left = Math.max(...HUES.map(c => Math.abs(a[c].r - b[c].r) + Math.abs(a[c].b - b[c].b)));
  }
  /* light from the sky, and fresh pictures of the far trees in that light */
  relight() {
    const R = this.r, u = this.skyM.uniforms; u.env.value = 1; const old = this.envT; this.envT = this.pm.fromScene(this.envS, .02, 1, 100); u.env.value = 0; this.scene.environment = this.shotS.environment = this.envT.texture; this.shotS.environmentIntensity = this.th.amb; old?.dispose();
    this.shotL.color.copy(this.sun.color); this.shotL.intensity = this.sun.intensity * .8; this.shotL.position.copy(this.dir); const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(); R.setClearColor('#1d3024', 0); R.setRenderTarget(this.shot); R.clear(); R.render(this.shotS, this.shotC); R.setRenderTarget(null); R.setClearColor(cc, ca);
  }

  animals(S, std) {
    /* fine grain on the skin of a thing itself: fur in strokes, packed snow in crumbs */
    const grain = (m, sc, amt, col) => { m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = 'varying vec3 vO;\n' + GLSL + `float g3(vec3 p){return fb(p.xy+p.z*.7)+fb(p.zy*1.1-p.x*.6+9.);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 gp=vO*vec3(${sc});float g0=g3(gp);diffuseColor.rgb*=1.+(g0-.98)*${col};`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition);float a=dFdx(g0),b=dFdy(g0);vec3 r1=cross(Y,normal),r2=cross(normal,X);float dt=dot(X,r1);normal=normalize(abs(dt)*normal-sign(dt)*(a*r1+b*r2)*${amt});}`); }; m.customProgramCacheKey = () => 'grain' + sc + amt + col; return m; };
    this.cross.stone = grain(this.cross.stone, '3.,3.,3.', '.05', '.35');
    const d = deerParts(), m = grain(std({ roughness: .95 }), '46.,30.,13.', '.012', '.85'), herd = this.herd = []; for (let i = 0; i < 6; i++) {
      const g = new T.Group(), mesh = (geo, p, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m), h = new T.Group(); h.position.set(x, y, z); o.castShadow = o.receiveShadow = true; h.add(o); p.add(h); return h; }; const b = new T.Group(); g.add(b); mesh(d.body, b); const horn = mesh(d.horn, b), legs = [];
      for (const [x, z, u, l, ky, hind] of [[-.1, -.42, d.fu, d.fl, .43, 0], [.1, -.42, d.fu, d.fl, .43, 0], [-.105, .43, d.hu, d.hl, .43, 1], [.105, .43, d.hu, d.hl, .43, 1]]) { const h = mesh(u, b, x, hind ? .93 : .9, z), k = mesh(l, h, 0, -ky, 0); legs.push({ h, k, hind, x }); } g.visible = false; S.add(g); herd.push({ g, b, legs, horn, used: null });
    }
    const sg = snowball(), sm = grain(std({ roughness: .85 }), '5.,5.,5.', '.11', '.28'); this.balls = Array.from({ length: 5 }, () => { const o = new T.Mesh(sg, sm); o.castShadow = o.receiveShadow = true; o.visible = false; o.rotation.order = 'YXZ'; S.add(o); return { o, used: null }; });
    /* power-ups: a glass bubble, the thing inside, and a glow on the snow */
    const fres = (col, k) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: C(col) }, k: { value: k }, t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p;void main(){p=position;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,v,p;uniform vec3 c;uniform float k,t;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));float h=pow(max(dot(reflect(-v,n),normalize(vec3(.4,.8,.4))),0.),60.);float b=.5+.5*sin(p.y*9.-t*4.);gl_FragColor=vec4(c*(pow(f,2.4)*1.5+.05+b*f*.12)+vec3(h*.8),1.)*k;}' });
    const COL = { shield: '#58a8ff', magnet: '#ff5a4d', boost: '#ffc53a' }, halo = canvasTex(128, 128, q => { const g = q.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffffff66'); g.addColorStop(.72, '#ffffff22'); g.addColorStop(.8, '#ffffffaa'); g.addColorStop(.86, '#ffffff22'); g.addColorStop(1, '#fff0'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); });
    this.powers = Object.keys(COL).flatMap(k => [0, 1].map(() => { const g = new T.Group(), i = new T.Mesh(powerGeo[k](), std({ roughness: .28, metalness: .35, emissive: COL[k], emissiveIntensity: .22 })); i.castShadow = true; i.scale.setScalar(1.25); const b = new T.Mesh(ball(.68, 40), fres(COL[k], 1)), r = new T.Mesh(new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: halo, color: COL[k], transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .7 })); g.add(i, b, r); g.visible = false; S.add(g); return { k, g, i, b, r, used: null }; }));
    this.bubble = new T.Mesh(ball(1.25, 48), fres('#58a8ff', .8)); this.bubble.visible = false; S.add(this.bubble);
    /* streaks of snow when the boost is on */
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(90 * 6), 3)); this.streaks = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); this.streaks.frustumCulled = false; S.add(this.streaks);
  }

  /* start a new run on this course */
  load(course) {
    this.cross.clear(); this.holes.value.fill(1e9); this.movers = []; for (const l of [this.herd, this.balls, this.powers]) for (const o of l) { o.used = null; (o.g || o.o).visible = false; }
    this.course = course; for (const p of Object.values(this.pool)) p.clear(); this.items = []; this.scen = []; this.row = null; this.forestAt = -4; this.lastTrack = null; this.track.geometry.attributes.position.array.fill(0); this.track.geometry.attributes.position.needsUpdate = true; this.ti = 0;
    this.setTheme(course.theme(0), 1); this.relight(); this.litAt = 0; this.dark = 0; this.camP = null;
    const L = course.level; this.arch.visible = !!L; if (L) {
      const s = L.len, w = course.hw(s) + 1.4, pts = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; pts.push(new T.Vector3(-Math.cos(a) * w * (1 + .06 * Math.sin(a)), Math.pow(Math.sin(a), .55) * 7.6 - .5, 0)); }
      this.arch.position.set(course.cx(s), course.y(course.cx(s), s), -s); this.arch.children[0].geometry.dispose(); this.arch.children[0].geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .72, 22); const k = this.arch.children[1]; k.scale.set(w * 1.15, w * .18, 1); k.position.set(0, 6.1 - w * .09, .1);
    }
    do this.stream(0); while (this.cross.list.some(g => g.todo.length));
  }
  stream(s) {
    const c = this.course, P = this.pool; if (this.cross.stream(c, s, SEE - 20)) this.holes.value.set(this.cross.holes());
    for (const o of c.fill(s + SEE)) {
      const y = c.y(o.x, o.s), z = -o.s; o.y = y;
      if (o.t === 'gate') { const k = P[o.red ? 'flagR' : 'flagB']; o.p = [[k, k.add(o.x - o.w, c.y(o.x - o.w, o.s), z)], [k, k.add(o.x + o.w, c.y(o.x + o.w, o.s), z)]]; }
      else if (o.t === 'log') { o.p = []; const n = Math.ceil(o.w * 2 / 3); for (let i = 0; i < n; i++) { const x = o.x - o.w + (i + .5) * o.w * 2 / n; o.p.push([P.log, P.log.add(x, c.y(x, o.s) - .05, z, (hash(i, o.s) - .5) * .12)]); } }
      else if (o.t === 'cross') o.p = null; else if (o.t === 'deer' || o.t === 'ball') { o.p = null; o.x0 = c.cx(o.s) - o.dir * (c.hw(o.s) + (o.t === 'deer' ? 9 : 7)); o.x = o.x0; o.go = 0; o.s1 = o.s; this.movers.push(o); }
      else if (o.t === 'power') { o.p = null; const u = this.powers.find(q => q.k === o.k && !q.used); if (u) { u.used = o; o.u = u; u.g.visible = true; u.g.position.set(o.x, y, z); } }
      else if (o.t === 'ramp') o.p = [[P.ramp, P.ramp.add(o.x, y - .12, z)]];
      else if (o.t === 'coin') o.p = [[P.coin, P.coin.add(o.x, y + .8 + (o.h || 0), z)]];
      else if (o.t === 'tree') { o.y -= .25; this.plant(o); }
      else o.p = [[P[o.t], P[o.t].add(o.x, y - .12, z, o.t === 'snowman' ? (hash(o.s) - .5) : hash(o.s) * 6, o.z || 1)]];
      this.items.push(o);
    }
    while (this.forestAt * 6 < s + SEE) for (const o of c.forest(this.forestAt++)) { o.y = c.y(o.x, o.s) - .3; this.plant(o); this.scen.push(o); }
    for (const list of [this.items, this.scen]) for (const o of list) if (o.pic && o.s < s + NEAR) this.plant(o, true);
    for (const list of [this.items, this.scen]) while (list.length && list[0].s < s - 16) this.hide(list.shift());
    const row = Math.floor(s / STEP); if (row === this.row) return; this.row = row;
    const { gp, gn, ge, off } = this, s0 = row * STEP, y0 = c.y(0, s0), W = COLS * 3; this.gmesh.position.set(0, y0, -s0); let i = 0;
    for (let r = 0; r < ROWS; r++) { const ss = s0 + (r - BACK) * STEP, cx = c.cx(ss), hw = c.hw(ss);
      for (let k = 0; k < COLS; k++, i += 3) { gp[i] = cx + off[k]; gp[i + 1] = c.y(gp[i], ss, cx, hw) - y0; gp[i + 2] = -(r - BACK) * STEP; ge[i] = Math.abs(off[k]) - hw; ge[i + 1] = off[k]; ge[i + 2] = ss; } }
    for (let r = 0, i = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++, i += 3) {
      const a = k ? i - 3 : i, b = k < COLS - 1 ? i + 3 : i, d = r ? i - W : i, e = r < ROWS - 1 ? i + W : i, ax = gp[b] - gp[a], ay = gp[b + 1] - gp[a + 1], bx = gp[e] - gp[d], by = gp[e + 1] - gp[d + 1], bz = gp[e + 2] - gp[d + 2];
      let nx = ay * bz, ny = -ax * bz, nz = ax * by - ay * bx; const l = 1 / Math.hypot(nx, ny, nz); gn[i] = nx * l; gn[i + 1] = ny * l; gn[i + 2] = nz * l; }
    for (const k of ['position', 'normal', 'edge']) this.ground.attributes[k].needsUpdate = true;
  }
  /* a tree as a picture (far) or as the real thing (near) */
  plant(o, near = o.s < this.row * STEP + NEAR) {
    this.hide(o); const k = Math.floor(hash(o.s * 9, 3) * TREES), P = this.pool, a = hash(o.s * 7) * 6.28, z = (o.z || 1) * (o.t === 'pine' ? 1.12 : 1), r = (hash(o.s * 5, 8) - .5) * .06; o.pic = !near;
    o.p = near ? [[P['leaf' + k], P['leaf' + k].add(o.x, o.y, -o.s, a, z, r)], [P['bark' + k], P['bark' + k].add(o.x, o.y, -o.s, a, z, r)]] : [[P['pic' + k], P['pic' + k].add(o.x, o.y, -o.s, 0, z, r)]];
  }
  hide(o) { for (const [p, i] of o.p || []) p.drop(i); o.p = null; if (o.u) { o.u.used = null; o.u.g.visible = false; o.u = null; } }

  puff(x, y, z, vx, vy, vz, n, spread = 1) { const a = this.spray.geometry.attributes.position.array; while (n-- > 0) { const i = this.si = (this.si + 1) % SPRAY, v = this.sv[i], r = () => (Math.random() - .5) * spread; a[i * 3] = x + r() * .4; a[i * 3 + 1] = y; a[i * 3 + 2] = z + r() * .4; v.x = vx + r() * 3; v.y = vy + Math.random() * 1.6 * spread; v.z = vz + r() * 3; v.l = .4 + Math.random() * .5; } }

  /* deer and rolling snowballs */
  drawMovers(p, dt, time) {
    const c = this.course; for (const o of this.movers) {
      const deer = o.t === 'deer', list = deer ? this.herd : this.balls; if (!o.m && o.go && !o.gone) { o.m = list.find(q => !q.used); if (o.m) { o.m.used = o; if (deer) { o.m.horn.visible = o.buck; } } } if (!o.m) continue; const m = o.m, y = c.y(o.x, o.s), obj = m.g || m.o;
      if (o.gone || o.s < p.s - 14) { obj.visible = false; m.used = null; o.m = null; o.gone = 1; continue; } obj.visible = true;
      if (deer) {
        const f = o.dist * 1.42 + o.s1, hop = Math.max(0, Math.sin(f)) * .34, sl = Math.atan(c.y(o.x + .5, o.s) - c.y(o.x - .5, o.s)); obj.position.set(o.x, y + hop * o.z - .04, -o.s); obj.rotation.set(0, -o.dir * Math.PI / 2 + o.turn, 0); obj.scale.setScalar(o.z * 1.12); m.b.rotation.x = Math.cos(f) * .13 + sl * o.dir; m.b.position.y = 0;
        for (const [i, l] of m.legs.entries()) { const a = f + (l.hind ? 2.5 : 0) + (i % 2) * .42, s = Math.sin(a), k = Math.cos(a); l.h.rotation.x = s * (l.hind ? .82 : .78) + (l.hind ? .12 : -.02); l.k.rotation.x = l.hind ? .22 + Math.max(0, k) * -1.25 - .3 : -Math.max(0, k) * 1.45; }
        if (dt && hop < .05 && Math.random() < .5) this.puff(o.x, y + .1, -o.s, o.dir * 1.5, 1.4, 0, 5, .9);
      } else { const r = o.z; obj.position.set(o.x, y + r * .86 + Math.abs(Math.sin(o.dist * 1.1)) * .06, -o.s); obj.scale.setScalar(r); obj.rotation.set(-o.dist / r, -Math.atan2(o.dir * o.vx, o.vs), 0); if (dt && Math.random() < .8) this.puff(o.x, y + .15, -o.s + r * .5, 0, 1.6, .5, 3, 1.5); }
    }
    while (this.movers.length && this.movers[0].gone) this.movers.shift();
    for (const u of this.powers) if (u.used) { const b = Math.sin(time * 2.2 + u.used.s) * .09; u.i.position.y = u.b.position.y = 1.15 + b; u.i.rotation.y = time * 1.7; u.r.position.y = .12; u.r.rotation.x = Math.atan(c.y(u.used.x, u.used.s + 1.5) / 3 - c.y(u.used.x, u.used.s - 1.5) / 3); u.r.material.opacity = .5 + Math.sin(time * 4) * .15; u.b.material.uniforms.t.value = time; }
  }

  /* p: the state of the player */
  draw(p, dt, time, still) {
    const c = this.course, S = this.skier.g, z = -p.s, gy = c.y(p.x, p.s), y = gy + p.h;
    this.setTheme(c.theme(p.s), 1 - Math.exp(-dt * .9)); this.stream(p.s); this.skyM.uniforms.t.value = time;
    /* a new time of day also changes the light from the sky */
    if (this.left > .004) { this.dark = 1; if (time - this.litAt > .7) { this.relight(); this.litAt = time; } } else if (this.dark) { this.dark = 0; this.relight(); }
    const pit = Math.atan2(c.y(p.x, p.s + 1) - c.y(p.x, p.s - 1), 2);
    this.cross.update(time, this.scene.fog.color, this.night); this.drawMovers(p, dt, time);
    S.position.set(p.x, y, z); S.rotation.set(p.h > .05 ? pit * .4 : pit, -p.head - (p.spin || 0), 0, 'YXZ');
    /* a flip turns around the belly, not around the feet */
    if (p.flip) { S.position.y += .95 - Math.cos(p.flip) * .95; S.position.z -= Math.sin(p.flip) * .95 * Math.cos(p.head); S.rotation.x += p.flip; }
    if (p.drop > 0) { S.rotation.x -= p.drop * 1.6; S.rotation.z = Math.sin(p.drop * 5) * .5; }
    const B = this.bubble; B.visible = p.shield > 0 && !(p.shield < 2.5 && Math.sin(time * 18) > .3); if (B.visible) { B.position.set(p.x, y + .85, z); B.material.uniforms.t.value = time; }
    const sk = this.streaks, bo = p.boost > 0 ? 1 : 0; sk.material.opacity += (bo * .5 - sk.material.opacity) * (1 - Math.exp(-dt * 5)); sk.visible = sk.material.opacity > .02; if (sk.visible) { const a = sk.geometry.attributes.position, C2 = this.cam.position; for (let i = 0; i < 90; i++) { const an = hash(i, 1) * 6.28, r = 2.2 + hash(i, 2) * 6, q = -((hash(i, 3) * 40 - time * 55) % 40 + 40) % 40, X = C2.x + Math.cos(an) * r, Y = C2.y + Math.sin(an) * r * .7; a.setXYZ(i * 2, X, Y, C2.z + q); a.setXYZ(i * 2 + 1, X, Y - .25, C2.z + q - 1.6); } a.needsUpdate = true; } this.skier.pose({ ...p, air: p.h > .05 }, dt);
    this.skier.body.rotation.x = p.fall > 0 ? -Math.min(1, (1.3 - p.fall) * 4) * Math.min(1, p.fall * 2.5) * 1.25 : 0; S.visible = !(p.safe > 0 && p.fall <= 0 && Math.sin(time * 24) > .4);

    for (const o of this.items) if (o.t === 'coin' && o.p && o.s < p.s + 90) { const [k, i] = o.p[0]; k.set(i, o.x, o.y + .8 + (o.h || 0) + Math.sin(time * 3 + o.s) * .1 + (o.dy || 0), -o.s - (o.ds || 0), time * 2.4 + o.s, 1); }

    if (p.h <= .05 && p.h > -.05 && p.v > 1) {
      if (!this.lastTrack || Math.hypot(p.x - this.lastTrack.x, p.s - this.lastTrack.s) > .9) {
        const L = this.lastTrack, a = this.track.geometry.attributes.position, ch = Math.cos(p.head), sh = Math.sin(p.head), pt = (o, w) => { const x = o.x + ch * w, s = o.s - sh * w; return [x, c.y(x, s) + .035, -s]; };
        if (L && Math.hypot(p.x - L.x, p.s - L.s) < 4) for (const w of [-.17, .17]) { a.array.set([...pt(L, w - .06), ...pt(L, w + .06), ...pt(p, w - .06), ...pt(p, w + .06)], this.ti * 12); this.ti = (this.ti + 1) % (this.TN * 2); a.needsUpdate = true; }
        this.lastTrack = { x: p.x, s: p.s };
      }
      const e = Math.abs(p.lean) * p.v / 22 + p.brake * p.v / 14 + (p.off ? .5 : 0); if (dt && Math.random() < e * 2) this.puff(p.x - Math.sign(p.lean || 1) * .3, gy + .1, z + .6, -p.lean * 4, 1.2, -p.v * .5, Math.ceil(e * 7));
    } else this.lastTrack = null;
    const a = this.spray.geometry.attributes.position; for (let i = 0; i < SPRAY; i++) { const v = this.sv[i]; if (v.l <= 0) continue; v.l -= dt; v.y -= 7 * dt; a.array[i * 3] += v.x * dt; a.array[i * 3 + 1] += v.y * dt; a.array[i * 3 + 2] += v.z * dt; if (v.l <= 0) a.array[i * 3 + 1] = -99999; } a.needsUpdate = true;

    /* camera */
    const wide = clamp(1.5 / this.cam.aspect, 1, 2), hx = Math.sin(p.head * .35); const want = p.view === 'menu' ? [p.x - .6, y + 1.7, z + 4.6] : [p.x - hx * 6 , gy + (p.h > 0 ? p.h * .62 : p.h * .1) + 3.7 + (wide - 1) * 1.5, z + 6.8 * (1 + (wide - 1) * .4)];
    this.camP ||= want; const kx = 1 - Math.exp(-dt * 7); this.camP[0] += (want[0] - this.camP[0]) * kx; this.camP[1] += (want[1] - this.camP[1]) * (1 - Math.exp(-dt * 12)); this.camP[2] = want[2];
    this.cam.position.set(...this.camP); const f = 58 + clamp(p.v, 0, 45) * .5 + bo * 9; this.cam.fov += (f - this.cam.fov) * (1 - Math.exp(-dt * 3)); this.cam.updateProjectionMatrix();
    if (p.view === 'menu') this.cam.lookAt(p.x - (this.cam.aspect > 1 ? 1.5 : 0), y + (this.cam.aspect > 1 ? 1.15 : 2.2), z - 1); else { const s = p.s + 12, x = mix(p.x, c.cx(s), .3); this.cam.lookAt(x, c.y(x, s) + 1.2 + (p.h > 0 ? p.h * .5 : Math.max(-9, p.h * .8)), -s); }
    if (p.shake > 0 && !still) this.cam.position.x += (Math.random() - .5) * p.shake * .25, this.cam.position.y += (Math.random() - .5) * p.shake * .25;
    this.far.position.set(this.cam.position.x, this.cam.position.y - 8, this.cam.position.z);
    const D = this.dir, tx = p.x + D.x * 12, ts = p.s + 22; this.sun.target.position.set(tx, c.y(p.x, ts), -ts); this.sun.position.copy(this.sun.target.position).addScaledVector(D, 120);

    const q = this.flakes.geometry.attributes.position, o = this.fo, cp = this.cam.position, n = Math.round(1400 * this.th.fall); this.flakes.geometry.setDrawRange(0, n);
    const w = (v, m) => ((v % m) + m) % m; for (let i = 0; i < n; i++) { const j = i * 3; q.array[j] = cp.x - 18 + w(o[j] * 36 - cp.x + time * 1.2, 36); q.array[j + 1] = cp.y - 9 + w(o[j + 1] * 18 - cp.y - time * (2 + o[j]), 18); q.array[j + 2] = cp.z - 32 + w(o[j + 2] * 34 - cp.z, 34); } q.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
}
