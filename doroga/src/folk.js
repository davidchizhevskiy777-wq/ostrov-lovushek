// Жители: люди, гномы, эльфы, орки. Тела и одежда готовятся заранее (tools/people.py), здесь их распаковываем, красим и оживляем.
import * as T from 'three';
import { mat, tex, clamp } from './core.js';
import bin from '../assets/folk.men'; import skinT from '../assets/folk_skin.webp'; import hairT from '../assets/folk_hair.webp';

let J, buf, M; const geo = {}, KEY = {};
export async function loadFolk(src = bin) {
  const r = await new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(r).getUint32(0, true); J = JSON.parse(new TextDecoder().decode(new Uint8Array(r, 4, n))); buf = [r, 4 + n];
  for (const c in J.clips) { const k = J.clips[c], tm = Float32Array.from({ length: k.n }, (_, i) => i / (k.n - 1) * k.d); KEY[c] = Object.entries(k.rot).map(([b, o]) => [b, o]); k.tm = tm; }
}
const arr = (C, o, n) => new C(buf[0], buf[1] + o, n);
const undo = (C, o, n, k) => { const a = arr(C, o, n * k), r = new Float32Array(n * k), mask = C === Uint16Array ? 65535 : 255, sg = C === Int8Array; for (let c = 0; c < k; c++) { let s = 0; for (let i = 0; i < n; i++) { s = (s + a[c * n + i]) & mask; r[i * k + c] = sg ? (s > 127 ? s - 256 : s) : s; } } return r; };
function shape(name) {
  if (geo[name]) return geo[name]; const m = J.men[name], n = m.n, P = undo(Uint16Array, m.p, n, 3), N = undo(Int8Array, m.nr, n, 3), uv = undo(Uint16Array, m.uv, n, 2), kd = arr(Uint8Array, m.kd, n), si = arr(Uint8Array, m.si, n * 4), sw = arr(Uint8Array, m.sw, n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = m.lo[c] + P[i * 3 + c] / 65535 * (m.hi[c] - m.lo[c]); N[i * 3 + c] /= 127; } const k = kd[i]; uv[i * 2] = uv[i * 2] / 65535 + (k === 1 ? 2 : k === 2 ? 4 : k >= 9 ? k : 0) * (k >= 9 ? 1 : 1); if (k >= 9) uv[i * 2] = k + .5; uv[i * 2 + 1] /= 65535; for (let c = 0; c < 4; c++) { SI[i * 4 + c] = si[c * n + i]; SW[i * 4 + c] = sw[c * n + i]; } }
  const ix = undo(Uint16Array, m.ix, m.t, 1), I = new Uint16Array(ix), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); return geo[name] = { g, m, ci: arr(Uint8Array, m.ci, n), ao: arr(Uint8Array, m.ao, n) };
}
// цвета по умолчанию; у каждого жителя можно заменить
export const COL = { skin: '#ffffff', eye: '#5b4a2e', hair: '#5a3c22', beard: '#5a3c22', shirt: '#b5a88c', legs: '#4d3f30', tunic: '#5d4630', robe: '#3f4a5c', boots: '#4a3020', sole: '#241a12', belt: '#4b2f1b', gold: '#c79a45', steel: '#8f959e', mail: '#7d828a', dark: '#16130f', cape: '#6d1f1d', gloves: '#3e2a1c', fur: '#6f5f4c', vest: '#6b4a22', wood: '#6b4a2c', horn: '#cdbf9d', straw: '#b99a55', gem: '#7fb7d8', bronze: '#a9823c', tabard: '#7a1f1c', tabard2: '#c9b27a', plume: '#7a1f1c', apron: '#8d7f66', cloak: '#46552f' };
const FR = /* glsl */`
float K=floor(vUv.x),M=0.;vec3 mc=vec3(1.);float hB=0.,kB=0.;
if(K<1.){vec3 t=texture2D(uSkin,vUv).rgb;t=mix(t,vec3(dot(t,vec3(.4,.4,.2))*1.15),smoothstep(.06,.25,max(vC.r,max(vC.g,vC.b))-min(vC.r,min(vC.g,vC.b)))*.75);a*=t;float d=texture2D(uNz,vB.xy*9.+vB.z*5.).g;ro=.46+.12*d;sp=.035;hB=texture2D(uNz,(abs(vN.x)>.6?vB.zy:vB.xy)*17.).r;kB=.0009;tr=a*vec3(.55,.16,.09);}
else if(K<4.){vec2 h=texture2D(uHair,vUv-vec2(2.,0.)).rg;A=sat((h.g*(1.+.25*max(0.,log2(max(fwidth(vUv.x),fwidth(vUv.y))*1024.)))-.5)/max(fwidth(h.g),1e-4)+.5);if(A<.02)discard;float st=texture2D(uNz,vec2((vB.x+vB.z*.8)*9.,vB.y*.55)).r*.65+texture2D(uNz,vec2((vB.x-vB.z*.7)*27.,vB.y*1.3+.4)).g*.45;a*=h.r*1.75*(.35+1.15*st);ro=.5;sp=.03*h.r;tr=a*.15;}
else if(K<6.){vec2 q=(vUv-vec2(4.,0.))*2.-1.;float r=length(q);float an=atan(q.y,q.x);float ir=smoothstep(.375,.35,r),pu=smoothstep(.15,.125,r);float f=.7+.5*texture2D(uNz,vec2(an*.9,r*.8)).r+.35*smoothstep(.2,.33,r)*-1.;vec3 w=vec3(.72,.67,.62)*mix(1.,.62,smoothstep(.35,.9,r));w=mix(w,vec3(.5,.18,.13),smoothstep(.5,1.,r)*.5);a=mix(w,vC.rgb*f*1.3,ir);a=mix(a,vec3(.006),pu);a*=1.-.55*smoothstep(.33,.37,r)*smoothstep(.42,.37,r);a*=mix(.38,1.,smoothstep(.36,.0,q.y-.04*r));ro=.06;sp=.06;}
else if(K<10.){float y=vB.y*6.+vB.z*3.;float s=texture2D(uNz,vec2((vB.x+vB.z*.7)*7.+.4*sin(y),y*.12)).r*.6+texture2D(uNz,vec2((vB.x-vB.z*.6)*19.,y*.3)).g*.5;a*=.45+s*1.05;hB=s;kB=.004;ro=.5;sp=.03;}
else{vec3 nb=abs(vN),bw=pow(nb,vec3(6.));bw/=bw.x+bw.y+bw.z;
#define TN(q,sw) (texture2D(uNz,vB.zy*(q)).sw*bw.x+texture2D(uNz,vB.xz*(q)).sw*bw.y+texture2D(uNz,vB.xy*(q)).sw*bw.z)
float n1=TN(1.3,r),n2=TN(4.7,g),n3=TN(15.,r);float s0=bw.x>.5?1.:0.;vec2 p=bw.y>.6?vB.xz:mix(vB.xy,vB.zy,s0);float sm=smoothstep(.5,.62,max(bw.x,max(bw.y,bw.z)));
if(K<12.){float q=K<11.?2100.:3200.,fw=smoothstep(1.3,.2,max(fwidth(p.x),fwidth(p.y))*q)*sm;float th=sin(p.x*q)*sin(p.y*q);float fd=TN(vec2(2.1,.7),r);a*=.62+.4*n1+.25*n2+.12*n3;a*=1.+.2*th*fw;hB=fd*1.7+n1*1.1+n2*.35;kB=.009;ro=.94;sp=.012;tr=a*.06;}
else if(K<13.){a*=.55+.45*n1+.35*n2;float cr=smoothstep(.42,.6,n3)*.5+n2*.6;hB=cr;kB=.002;a=mix(a,a*1.5+.02,smoothstep(.62,.8,n2)*(.25+vUv.y));ro=.52+.25*n3;sp=.04;}
else if(K<14.){vec2 g=p*vec2(118.,150.);g.x+=.5*step(1.,mod(g.y,2.));vec2 f=fract(g)-.5;float fw=max(fwidth(g.x),fwidth(g.y)),rr=length(f*vec2(1.,1.15));float rg=smoothstep(.16,.05,abs(rr-.36));float vis=smoothstep(.95,.35,fw)*sm;a*=mix(.55,rg*.95+.1,vis)*(.7+.5*n1);M=1.;mc=a*1.9;hB=mix(.5,rg,vis)+n1*2.;kB=.0022;ro=.4;sp=.2;a*=.4;}
else if(K<15.){float sc=TN(vec2(1.7,34.),r)*.5+TN(vec2(29.,2.1),g)*.5;float rs=smoothstep(.52,.78,n1*.6+n2*.45)*(.35+vUv.y);ro=.22+.22*sc+.3*rs;M=1.-rs*.65;mc=a*(.72+.45*n1);a=mix(a*.2,vec3(.13,.07,.038),rs*.75);sp=.3;hB=n1*1.6+n2*.25;kB=.004;}
else if(K<16.){float s=TN(vec2(24.,5.),r);a*=.35+s*1.15;hB=s*1.5+n2;kB=.012;ro=.9;sp=.02;tr=a*.25;}
else if(K<17.){M=1.;mc=a*(.75+.4*n2);a*=.3;ro=.24+.2*n3;sp=.3;hB=n2;kB=.002;}
else if(K<18.){float s=TN(vec2(9.,.8),r);a*=.5+s*.9;hB=s;kB=.004;ro=.7;sp=.03;}
else{float s=TN(vec2(5.,14.),r);a*=.6+.6*s;hB=s;kB=.003;ro=.4;sp=.05;}}
if(kB>0.){vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=clamp(dFdx(hB),-.3,.3)*kB,hy=clamp(dFdy(hB),-.3,.3)*kB;vec3 r1=cross(dy,n),r2=cross(n,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*(hx*r1+hy*r2);vec3 nn=normalize(abs(dt)*n-gr);n=normalize(mix(n,nn,smoothstep(9.,2.5,length(uEye-vW))*.9+.1));}
`;
const PO = 'if(M>0.){vec3 r=reflect(-v,n);float e=r.y+(texture2D(uNz,r.xz*.35+r.y*.2).r-.5)*.35;vec3 en=mix(uGndA*.35,uSkyA*1.7,smoothstep(-.05,.16,e))*mix(.55,1.,smoothstep(.0,.8,abs(e)));en+=uSunC*sd*.10*smoothstep(.55,1.,dot(r,uSun));en+=lamps(vW,r,v,ro,.35,0.)*.55;c+=en*mc*M*ao*mix(.8,1.15,pow(1.-sat(dot(n,v)),3.));}';
export function folkMat() { if (M) return M; const skin = tex(skinT, { srgb: true, clampS: true }), hair = tex(hairT, { clampS: true }); M = mat({ vcol: 1, rough: .9, spec: .02, wetK: .3, side: T.DoubleSide, soft4: 1, vpars: 'varying vec3 vB;', vlocal: 'vB=position;', fpars: 'varying vec3 vB;uniform sampler2D uSkin,uHair;', uni: { uSkin: { value: skin }, uHair: { value: hair } }, frag: FR, post: PO }); M.alphaToCoverage = true; return M; }
const q0 = new T.Quaternion(), clipOf = {};
function clips(name) {
  if (clipOf[name]) return clipOf[name]; const m = J.men[name], out = []; for (const c in J.clips) { const k = J.clips[c], tr = (k.tr ||= KEY[c].map(([b, o]) => { const next = Object.values(k.rot).concat(k.pos).filter(x => x > o).sort((x, y) => x - y)[0], cnt = next - o >= k.n * 8 ? k.n : 1, v = Float32Array.from(arr(Int16Array, o, cnt * 4), x => x / 32767); return new T.QuaternionKeyframeTrack(b + '.quaternion', cnt > 1 ? k.tm : [0], v); })), p = arr(Float32Array, k.pos, k.n * 3).slice(); for (let i = 0; i < p.length; i += 3) { p[i] *= m.r; p[i + 1] = m.ank + (p[i + 1] - .0227) * m.r - m.lo[1]; p[i + 2] *= m.r; } out.push(new T.AnimationClip(c, k.d, [...tr, new T.VectorKeyframeTrack('Body.position', k.tm, p)])); } return clipOf[name] = out;
}
export function folk(name, o = {}) { // живой человек; o.col замена цветов, o.s размер
  const S = shape(name), m = S.m, n = m.n, C = new Float32Array(n * 4), pal = m.cols.map(c => new T.Color((o.col && o.col[c]) || COL[c] || '#ff00ff')); for (let i = 0; i < n; i++) { const c = pal[S.ci[i]], k = i * 4; C[k] = c.r; C[k + 1] = c.g; C[k + 2] = c.b; C[k + 3] = S.ao[i] / 255; }
  const g = new T.BufferGeometry(); for (const k in S.g.attributes) g.setAttribute(k, S.g.attributes[k]); g.setIndex(S.g.index); g.setAttribute('color', new T.BufferAttribute(C, 4)); const root = new T.Object3D(), bones = [], inv = [], one = new T.Vector3(1, 1, 1); root.name = 'Root';
  J.bones.forEach((b, i) => { const x = new T.Bone(), p = J.par[i]; x.name = b; const w = new T.Matrix4().compose(new T.Vector3(...m.J[i]), new T.Quaternion(...m.B[i]).normalize(), one); inv.push(w.clone().invert()); (p < 0 ? root : bones[p]).add(x); (p < 0 ? w : inv[p].clone().multiply(w)).decompose(x.position, x.quaternion, x.scale); x.scale.set(1, 1, 1); bones.push(x); });
  const mesh = new T.SkinnedMesh(g, folkMat()); mesh.name = 'skin'; mesh.frustumCulled = false; mesh.userData.depth = mesh.material.userData.depth; for (const l of [1, 2]) mesh.layers.enable(l); root.add(mesh); mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4()); const G = new T.Group(); G.add(root); G.scale.setScalar(o.s || 1); const mix = new T.AnimationMixer(root), act = {}; for (const c of clips(name)) { const a = act[c.name] = mix.clipAction(c); a.play(); a.setEffectiveWeight(0); } const bone = { Root: root }; bones.forEach(b => bone[b.name] = b); return { g: G, root, mesh, mix, act, bone, w: {}, bs: bones, m, unit: 1 / (o.s || 1), J: Object.fromEntries(J.bones.map((b, i) => [b, m.J[i]])), name, rest: bones.map(b => b.quaternion.clone()) };
}
