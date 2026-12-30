// Земля, трава, цветы, папоротники, речка и небо.
import * as T from 'three';
import { U, mat, rng, clamp, lerp, sstep, LIB } from './core.js';
import * as W from './world.js';

const val = value => ({ value });
export const G = { uNear: val(new T.Vector4()), uRing: val(new T.Vector4()), uSkyT: val(new T.Vector3()), uSkyH: val(new T.Vector3()), uCloud: val(new T.Vector4(.5, 1, 0, 0)), uReflY: val(0), uReflK: val(1), uStar: val(0), uCone: val(new T.Vector4(0, 1, -1, 0)), uMoon: val(new T.Vector3(-.3, .5, -.8).normalize()) };
// общий цвет луга: одинаковый у травинок и у земли под ними
const GC = `vec3 grassC(vec2 p,float fo){float a=texture2D(uNz,p*.009).r,b=texture2D(uNz,p*.045+.3).g,c=texture2D(uNz,p*.021+.7).r;vec3 g=mix(vec3(.068,.135,.016),vec3(.17,.245,.03),sat(a*.9+b*.35-.1));g=mix(g,vec3(.25,.23,.05),smoothstep(.56,.82,c)*.55);g=mix(g,vec3(.045,.11,.022),smoothstep(.5,.2,c)*.5);return mix(g,vec3(.045,.085,.02)*(.7+b),fo*.8)*uGT;}`;

// A: карта (старая дорога или другой край). o.land: камень, мостовая, пепел и снег по второй маске
export function terrain(scene, TX, A = W, o = {}) {
  const land = !!o.land, m = mat({ rough: .95, defs: land ? { LAND: 1 } : null, uni: { uSoil: val(TX.soil_c), uSoilN: val(TX.soil_n), uDirt: val(TX.dirt_c), uDirtN: val(TX.dirt_n), uCob: val(TX.cobble_c), uCobN: val(TX.cobble_n), uRefl: U.uRefl, uReflY: G.uReflY, uReflK: G.uReflK, uInn: val(new T.Vector2(W.INN.x, W.INN.z)), uRockC: val(TX.moss_c), uRockN: val(TX.moss_n), uRkC: val(new T.Vector3(...(o.rock || [1, 1, 1]))), uAsC: val(new T.Vector3(...(o.ash || [.05, .045, .045]))), uDtC: val(new T.Vector3(...(o.dirt || [1, 1, 1]))), uRut: val(o.rut ?? 1) },
    fpars: `uniform sampler2D uSoil,uSoilN,uDirt,uDirtN,uCob,uCobN,uRefl,uRockC,uRockN;uniform float uReflY,uReflK,uRut;uniform vec3 uRkC,uAsC,uDtC;uniform vec2 uInn;${GC}`,
    frag: `vec2 p=vW.xz;vec4 mk=texture2D(uMM,huv(p));{float e=.42;vec2 q=vec2(e,0.);n=normalize(vec3(hAt(p-q)-hAt(p+q),2.*e,hAt(p-q.yx)-hAt(p+q.yx)));}g0=n;
float n1=texture2D(uNz,p*.07).g,n2=texture2D(uNz,p*.31).r,n3=texture2D(uNz,p*1.7).g,fo=mk.g,dp=mk.r*8.;float L=length(vW-uEye);
vec3 grass=grassC(p,fo)*mix(.46,1.15,smoothstep(6.,38.,L))*(.75+.5*n3);
vec3 lit=texture2D(uSoil,p*.23).rgb*texture2D(uSoil,p*.071+.3).rgb*2.6*mix(vec3(.5,.36,.2),vec3(.2,.26,.08),smoothstep(.45,.6,n1));vec3 dirt=texture2D(uDirt,p*.42).rgb*mix(vec3(1.35,1.3,1.02),vec3(.8,.74,.64),fo)*(.75+.5*n2)*uDtC;
float th=1.-mk.b;float road=1.-smoothstep(1.,2.5,dp+(n1-.5)*1.4+(n3-.5)*.7);float rut=(1.-smoothstep(.12,.42,abs(dp-.78-(n2-.5)*.3)))*uRut;
float bank=smoothstep(.93,.8,n.y);a=mix(grass,lit,smoothstep(.25,.7,fo+(n2-.5)*.5));float dk=max(max(rut,road*mix(mix(.85,.12,uRut),.75,fo)),bank*.55*smoothstep(.45,.65,n2));float sand=smoothstep(.5,.05,vW.y+(n2-.5)*.3);dk=max(dk,sand);a=mix(a,mix(dirt,vec3(.22,.19,.13)*(.7+.6*n3),sand*.6),dk);

#ifdef LAND
vec4 m2=texture2D(uM2,huv(p));float yard=m2.r;float cb=smoothstep(.3,.62,m2.r+(n2-.5)*.5*(1.-m2.r));
#else
float ci=length((p-uInn)*vec2(1.,1.05));float yard=1.-smoothstep(9.5,14.,ci+(n1-.5)*7.);float cb=yard*smoothstep(.2,.55,n2*.5+n1*.6+yard*.4);
#endif
vec3 nt=mix(texture2D(uSoilN,p*.23).xyz,texture2D(uDirtN,p*.42).xyz,dk);
if(cb>.01){a=mix(a,texture2D(uCob,p*.3).rgb*1.25,cb);nt=mix(nt,texture2D(uCobN,p*.3).xyz,cb);}
#ifdef LAND
float rk=smoothstep(.35,.65,m2.g+(n2-.5)*.45+smoothstep(.84,.66,n.y)*(1.-cb));vec3 rn3=vec3(0.);if(rk>.01){vec3 tb=pow(abs(n),vec3(4.));tb/=tb.x+tb.y+tb.z;vec3 wq=vW+(texture2D(uNz,vec2(vW.x+vW.z*.8,vW.y*1.3)*.0043,3.5).rgb-.5)*11.;vec3 tq=wq*.17,tq3=wq.yzx*.043;vec3 rc=texture2D(uRockC,tq.zy).rgb*tb.x+texture2D(uRockC,tq.xz).rgb*tb.y+texture2D(uRockC,tq.xy).rgb*tb.z;rc=mix(rc,1.25*(texture2D(uRockC,tq3.yx).rgb*tb.x+texture2D(uRockC,tq3.zy).rgb*tb.y+texture2D(uRockC,tq3.zx).rgb*tb.z),.55);vec3 tq2=vW*.71;rc*=.5+1.1*(texture2D(uRockC,tq2.zy).g*tb.x+texture2D(uRockC,tq2.xz).g*tb.y+texture2D(uRockC,tq2.xy).g*tb.z);vec3 x=texture2D(uRockN,tq.zy).xyz*2.-1.,y=texture2D(uRockN,tq.xz).xyz*2.-1.,z=texture2D(uRockN,tq.xy).xyz*2.-1.;rn3=vec3(0.,x.y,x.x)*tb.x+vec3(y.x,0.,y.y)*tb.y+vec3(z.x,z.y,0.)*tb.z;rc*=mix(1.25,.7,smoothstep(.4,.6,texture2D(uNz,vec2(vW.y*.21+n1*.3,p.x*.02+p.y*.017)).r));a=mix(a,rc*uRkC*1.9,rk);nt=mix(nt,vec3(.5,.5,1.),rk);}
float as=smoothstep(.3,.7,m2.b+(n2-.5)*.6*step(.01,m2.b));a=mix(a,uAsC*(.6+.9*n2)*(.7+.6*n3),as*(1.-rk*.7));
float sn=smoothstep(.35,.62,m2.a+(n2-.5)*.35+(n.y-.85)*.8*step(.01,m2.a));a=mix(a,vec3(.72,.78,.88)*(.92+.12*n3),sn);nt=mix(nt,vec3(.5,.5,1.),sn*.8);dk=max(dk,max(rk,max(as,sn)));
#endif
nt=nt*2.-1.;float nk=mix(.4,1.1,max(dk,fo));vec3 fl=n;n=normalize(n+vec3(nt.x,0.,-nt.y)*nk);
#ifdef LAND
n=normalize(n+rn3*rk*1.3);
#endif
ao*=mix(1.,.62,mk.a*smoothstep(60.,95.,L)+mk.a*.35);tr=grass*.35*(1.-dk)*(1.-fo)*smoothstep(10.,60.,L);
float dep=uWet*smoothstep(.985,.999,fl.y+.006);float pn=n2*.55+n1*.6;float prox=max(1.-smoothstep(1.2,4.6,dp),yard*.9);float pud=smoothstep(.56,.66,pn*.75+prox*.26+rut*.16*prox-cb*.05)*dep*step(.02,prox);
float dmp=uWet*max(pud,smoothstep(.35,.62,pn*.7+prox*.3));a*=mix(1.,.55,dmp);ro=mix(ro,.3,dmp);sp=mix(sp,.05,dmp);`,
    post: `if(pud>.01){vec2 rn=uRain>.01?ripN(p*2.6)*.55*uRain:vec2(0.);vec3 wn=normalize(vec3(rn.x+(texture2D(uNz,p*.4+uT*.02).g-.5)*.03,1.,rn.y+(texture2D(uNz,p*.4-uT*.02).r-.5)*.03));float F=.03+.97*pow(1.-sat(dot(wn,v)),5.);vec2 su=vec2(gl_FragCoord.x*uRes.x,1.-gl_FragCoord.y*uRes.y)+wn.xz*vec2(.11,.16);vec3 rc=mix(mix(uFogC,uSkyA,sat(v.y)),dec(texture2D(uRefl,su).rgb),uReflK);
vec3 w=a*.5*mix(uGndA,uSkyA,.8)*.3+rc*mix(.12,1.,F);w+=lamps(vW,wn,v,.16,-.5,2.)*.4+c*.42;vec3 h=normalize(uSun+v);w+=uSunC*sd*pow(sat(dot(wn,h)),300.)*6.;c=mix(c,w,pud);}` });
  const g = new T.Group(), C = 64, K = A.N / C; for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) {
    const cx = A.X0 + (a + .5) * C * A.TX, cz = A.Z0 + (b + .5) * C * A.TX, hot = land ? A.hot(cx, cz) : W.dPath(cx, cz) < 34 || W.dRiver(cx, cz) < 25, st = hot ? (land ? 1 : 2) : land ? 2 : 4, n = C / st, pos = [], nor = [], idx = [], uv = [], H = (i, j) => { const x = A.X0 + (i + .5) * A.TX, z = A.Z0 + (j + .5) * A.TX; return [x, A.Ht[Math.min(j, A.N - 1) * A.N + Math.min(i, A.N - 1)], z]; };
    for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) { const sk = i < 0 || j < 0 || i > n || j > n, [x, y, z] = H(a * C + clamp(i, 0, n) * st, b * C + clamp(j, 0, n) * st); pos.push(x, sk ? y - .6 : y, z); nor.push(0, 1, 0); uv.push(0, 0); }
    const w = n + 3; for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) { const q = j * w + i; idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeBoundingSphere(); const o = new T.Mesh(ge, m); o.matrixAutoUpdate = false; o.userData.depth = m.userData.depth; if (hot) o.layers.enable(2); o.renderOrder = 2; g.add(o); }
  scene.add(g); if (land) return g;
  // дальние холмы вокруг
  const S = 1500, M = 100, pos = [], nor = [], uv = [], idx = [], ox = 0, oz = -150, hh = (x, z) => W.natural(x, z), inB = (x, z, e) => x > W.X0 + e && x < W.X0 + W.SIZE - e && z > W.Z0 + e && z < W.Z0 + W.SIZE - e; const warp = t => Math.sign(t) * (Math.abs(t) * .35 + .65 * t * t);
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = ox + warp(i / M * 2 - 1) * S, z = oz + warp(j / M * 2 - 1) * S; let y = hh(x, z); if (inB(x, z, 2)) y -= 3; pos.push(x, y, z); const e = 4, nn = new T.Vector3(hh(x - e, z) - hh(x + e, z), 2 * e, hh(x, z - e) - hh(x, z + e)).normalize(); nor.push(nn.x, nn.y, nn.z); uv.push(0, 0); }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const q = j * (M + 1) + i; if ([q, q + 1, q + M + 1, q + M + 2].every(k => inB(pos[k * 3], pos[k * 3 + 2], 14))) continue; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.setIndex(idx);
  const fm = new T.Mesh(fg, mat({ fpars: GC, frag: `vec2 p=vW.xz;float t=smoothstep(.42,.56,texture2D(uNz,p*.0021).r*.7+texture2D(uNz,p*.011).g*.35);float k=texture2D(uNz,p*.045).g*.6+texture2D(uNz,p*.16).r*.5;a=mix(grassC(p,0.)*1.1,vec3(.03,.055,.018)*(.45+1.2*k),t);n=normalize(n+vec3(texture2D(uNz,p*.05).r-.5,0.,texture2D(uNz,p*.05+.5).r-.5)*1.4*t);tr=a*.4;` })); fm.frustumCulled = false; fm.layers.enable(2); fm.renderOrder = 3; scene.add(fm); return g;
}

/* ---------- растения, которые «едут» вместе с игроком: их рост считает видеокарта ---------- */
const SC = `attribute vec4 aO;uniform vec4 uTile;uniform vec4 uNear,uCone;${GC}
bool out0(vec2 p){vec2 d=p-uEye.xz;float l=length(d);return l>2.2&&dot(d,uCone.xy)<l*uCone.z;}
vec2 place(){vec2 o=aO.xy*uTile.x;return uTile.yz+mod(o-uTile.yz+uTile.x*.5,uTile.x)-uTile.x*.5;}`;
function field(scene, geo, n, S, opts, seed) { const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const r = rng(seed), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('aO', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const uTile = val(new T.Vector4(S, 0, 0, 1)); const m = mat({ ...opts, vpars: SC + (opts.vpars || ''), uni: { ...(opts.uni || {}), uTile, uNear: G.uNear, uCone: G.uCone } }), o = new T.Mesh(g, m); o.frustumCulled = false; o.userData = { S, tile: uTile, max: n, depth: m.userData.depth }; scene.add(o); return o; }
export function plants(scene, TX) {
  const blade = (seg, multi = 1) => { const p = [], u = [], n = [], ix = []; for (let q = 0; q < multi; q++) { const s0 = p.length / 3; for (let i = 0; i < seg; i++) for (const s of [-.5, .5]) { p.push(s, i / seg, q); u.push(s + .5, i / seg); n.push(0, 1, 0); } p.push(0, 1, q); u.push(.5, 1); n.push(0, 1, 0); for (let i = 0; i < seg - 1; i++) { const a = s0 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const a = s0 + (seg - 1) * 2; ix.push(a, a + 1, a + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
  const vw = (mid) => `float t=position.y,q=position.z;vec2 c0=place();float r1=fract(aO.z*17.3+q*.371),r2=fract(aO.w*9.7+q*.618);vec2 p=c0${mid ? `+(vec2(fract(aO.z*31.7+q*.73),fract(aO.w*23.1+q*.41))-.5)*uTile.w` : ''};vec4 mk=out0(p)?vec4(0.):texture2D(uMM,huv(p));vec2 e0=abs(p-uTile.yz)/(uTile.x*.5);float em=max(e0.x,e0.y);
if(mk.b<.012||em>1.||r2>smoothstep(.015,.2,mk.b)*1.02){wp=vec4(0.,-90.,0.,1.);vN=vec3(0.,1.,0.);vC=vec4(0.);vF=0.;}else{float cl=texture2D(uNz,p*.13).g,mac=texture2D(uNz,p*.02+.4).r;float H=(.16+mk.b*.84)*(.24+.3*r1)*(.6+.8*cl)*(.78+.55*mac);H*=step(r2,smoothstep(.015,.2,mk.b)*1.02)*(1.-smoothstep(.82,1.,em));
${mid ? 'vec2 e1=abs(p-uNear.xy)/uNear.z;float ne=max(e1.x,e1.y);H*=smoothstep(.72,1.,ne)*1.18;' : ''}
float an=r2*6.2831+cl*5.;vec2 ln=vec2(cos(an),sin(an));vec2 toE=normalize(uEye.xz-p+1e-3);vec2 sd=normalize(mix(vec2(-ln.y,ln.x),vec2(-toE.y,toE.x),.55)+1e-3);float wd=${mid ? '(.035+.03*r1)*(1.+length(uEye.xz-p)*.035)' : '(.014+.012*r1)*(1.+length(uEye.xz-p)*.075)'};wd*=smoothstep(0.,.16,H)*.75+.25;
float h0=hAt(p);float y0=h0-.04;vec3 w=windV(vec3(p.x,0.,p.y),1.,r1*2.);float t2=t*t;vec2 bend=ln*(.16+.42*r1)*H+w.xz*(.55+.45*r2)*H*.8;
vec2 pd=p-uPl.xz;float pl=length(pd);float pu=(1.-smoothstep(.12,.62,pl))*step(abs(y0-uPl.y),1.);bend+=pd/max(pl,.05)*pu*.45;H*=1.-pu*.55;
float bl=length(bend)/max(H,.02);wp=vec4(p.x+sd.x*position.x*wd*(1.-t2*.85)+bend.x*t2,y0+H*t*(1.-.24*min(bl*bl,1.5)*t),p.y+sd.y*position.x*wd*(1.-t2*.85)+bend.y*t2,1.);
if(H<.012)wp=vec4(0.,-90.,0.,1.);vec3 gn=vec3((h0-hAt(p+vec2(.5,0.)))*2.,1.,(h0-hAt(p+vec2(0.,.5)))*2.);vN=normalize(gn+vec3(sd.x*position.x*1.1,0.,sd.y*position.x*1.1)-vec3(bend.x,0.,bend.y)*.5+w*.35);
vec3 gc=grassC(p,mk.g);gc*=.8+.6*r1;gc=mix(gc,vec3(.33,.29,.1),step(.93,r2)*.7*(1.-mk.g));vC=vec4(gc*mix(vec3(.6,.66,.55),vec3(1.5,1.4,1.05),t),mix(.3,1.,pow(t,.7))*mix(1.,.75,mk.a));vF=t;}`;
  const fr = 'tr=a*vec3(1.55,1.4,.35)*vF*.95;ro=.5;sp=.0;', o = { side: T.DoubleSide, rough: .6, spec: 0, wetK: .5, soft4: 1, vworld: vw(0), frag: fr };
  const near = field(scene, blade(4), 78000, 22, o, 1), mid = field(scene, blade(2, 4), 50000, 88, { ...o, vworld: vw(1) }, 2); mid.userData.tile.value.w = .55; near.layers.enable(0);
  // цветы: рисуем кисточкой четыре вида
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d'), r = rng(6); const stem = (a, b, c, d, w = 5, col = '#5c7a2c') => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2 + (r() - .5) * 26, (b + d) / 2, c, d); x.stroke(); }, dot = (a, b, R, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, R, 0, 7); x.fill(); }, blad = (a, b, h, dx) => { x.fillStyle = `hsl(${82 + r() * 14} 48% ${24 + r() * 12}%)`; x.beginPath(); x.moveTo(a - 5, b); x.quadraticCurveTo(a + dx * .2, b - h * .6, a + dx, b - h); x.quadraticCurveTo(a + dx * .4 + 6, b - h * .5, a + 5, b); x.fill(); };
  for (let k = 0; k < 4; k++) { x.save(); x.translate((k % 2) * 512, (k >> 1) * 512); x.beginPath(); x.rect(2, 2, 508, 508); x.clip(); for (let i = 0; i < 9; i++) blad(130 + r() * 250, 512, 120 + r() * 150, (r() - .5) * 130);
    if (k === 0) for (const [sx, tx, ty, R] of [[225, 105, 215, 74], [250, 262, 96, 92], [280, 402, 190, 78], [262, 330, 300, 56], [240, 170, 330, 50]]) { stem(sx, 512, tx, ty + R * .8, 5); for (let i = 0; i < 15; i++) { const f = i / 14 * 2 - 1, ex = tx + f * R, ey = ty + f * f * R * .42 - 6 + (r() - .5) * 14; stem(tx, ty + R * .8, ex, ey + 4, 2.2, '#7d9a48'); const q = R * .19; for (let j = 0; j < 15; j++) { const a = r() * 6.28, d = Math.sqrt(r()) * q; dot(ex + Math.cos(a) * d * 1.25, ey + Math.sin(a) * d * .7, 1.8 + r() * 2.6, `hsl(${56 + r() * 20} ${18 + r() * 24}% ${78 + r() * 18}%)`); } } }
    if (k === 1) for (let i = 0; i < 9; i++) { const tx = 70 + i * 46 + r() * 20, ty = 90 + r() * 250; stem(256 + (tx - 256) * .4, 512, tx, ty, 5); for (let j = 0; j < 13; j++) { const a = j / 13 * 6.28; x.fillStyle = `hsl(50 12% ${88 + r() * 10}%)`; x.beginPath(); x.ellipse(tx + Math.cos(a) * 20, ty + Math.sin(a) * 14, 15, 6, Math.atan2(Math.sin(a) * .7, Math.cos(a)), 0, 7); x.fill(); } dot(tx, ty, 10, '#eab021'); }
    if (k === 2) for (let i = 0; i < 12; i++) { const tx = 60 + i * 34 + r() * 24, ty = 80 + r() * 270; stem(256 + (tx - 256) * .4, 512, tx, ty, 4); for (let j = 0; j < 5; j++) { const a = j / 5 * 6.28 + r(); dot(tx + Math.cos(a) * 11, ty + Math.sin(a) * 8, 10, `hsl(${46 + r() * 6} 96% ${50 + r() * 9}%)`); } dot(tx, ty, 6, '#c98c0c'); }
    if (k === 3) for (let i = 0; i < 6; i++) { const tx = 80 + i * 66 + r() * 24, ty = 70 + r() * 110; stem(256 + (tx - 256) * .45, 512, tx, ty, 5); for (let j = 0; j < 22; j++) { const f = j / 22; dot(tx + (256 - tx) * .28 * f + (r() - .5) * (14 + f * 22), ty + f * 200, 7 + r() * 5, `hsl(${252 + r() * 26} ${45 + r() * 20}% ${56 + r() * 18}%)`); } } x.restore(); }
  const ft = new T.CanvasTexture(cv); ft.colorSpace = T.SRGBColorSpace; ft.anisotropy = 4; ft.minFilter = T.LinearMipmapLinearFilter;
  const quad = new T.PlaneGeometry(1, 1).translate(0, .5, 0); const flowers = field(scene, quad, 6500, 58, { map: ft, leaf: .6, wetK: .5, vworld: `vec2 p=place();vec4 mk=out0(p)?vec4(1.,0.,0.,0.):texture2D(uMM,huv(p));vec2 e0=abs(p-uTile.yz)/(uTile.x*.5);float em=max(e0.x,e0.y);float pa=texture2D(uNz,p*.028+.15).r,pb=texture2D(uNz,p*.017+.6).r,cl=texture2D(uNz,p*.19).g;float d=mk.r*8.;float bank=smoothstep(7.5,3.5,d)*smoothstep(1.6,2.6,d);
float den=smoothstep(.5,.72,pa*.75+cl*.42)+bank*.75*smoothstep(.35,.6,cl);den*=(1.-smoothstep(.25,.6,mk.g))*smoothstep(.35,.7,mk.b);float k=pb+(aO.w-.5)*.22+bank*-.12;float ty=k<.5?0.:k<.6?1.:k<.74?2.:3.;float s=(ty<.5?.5:ty<1.5?.32:ty<2.5?.32:.42)*(.75+.5*aO.z)*step(fract(aO.z*7.7+aO.w*3.1),den)*(1.-smoothstep(.8,1.,em));
vec2 toE=normalize(uEye.xz-p+1e-3);float an=(aO.w-.5)*1.6;toE=mat2(cos(an),-sin(an),sin(an),cos(an))*toE;vec2 sd=vec2(toE.y,-toE.x);vec3 w=windV(vec3(p.x,0.,p.y),1.,aO.z*5.);float y=position.y;wp=vec4(p.x+sd.x*position.x*s*1.05+w.x*y*y*s*.7,hAt(p)-.03+y*s,p.y+sd.y*position.x*s*1.05+w.z*y*y*s*.7,1.);if(s<.02)wp=vec4(0.,-90.,0.,1.);vN=normalize(vec3(toE.x*.25,1.,toE.y*.25));vUv=vec2((uv.x+mod(ty,2.))*.5,(uv.y+1.-floor(ty*.5))*.5);vC=vec4(vec3(.72),mix(.35,1.,y));` }, 3);
  // папоротники и мелкая зелень леса
  const p = [], u = [], nn = [], ix = [], rr = rng(9); for (let f = 0; f < 11; f++) { const a = f / 11 * 6.28 + rr() * .4, L = .8 + rr() * .35, up = .75 + rr() * .5, dx = Math.cos(a), dz = Math.sin(a), s0 = p.length / 3; for (let i = 0; i <= 4; i++) { const t = i / 4, R = L * t * (.55 + .45 * t), y = up * L * (t - t * t * .72); for (const s of [-.5, .5]) { p.push(dx * R - dz * s * L * .62, y - Math.abs(s) * .1, dz * R + dx * s * L * .62); u.push(.5 + (s + .5) * .5, t * .5); nn.push(dx * .3, .9, dz * .3); } } for (let i = 0; i < 4; i++) { const q = s0 + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); fg.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); fg.setIndex(ix);
  const ferns = field(scene, fg, 620, 64, { map: TX.leaves, leaf: .55, color: '#93a873', vworld: `vec2 p=place();vec4 mk=out0(p)?vec4(1.,0.,0.,0.):texture2D(uMM,huv(p));vec2 e0=abs(p-uTile.yz)/(uTile.x*.5);float em=max(e0.x,e0.y);float d=mk.r*8.;float cl=texture2D(uNz,p*.06+.2).g;float den=smoothstep(.3,.6,mk.g)*smoothstep(.36,.58,cl)*.95+(1.-mk.g)*mk.a*.3*smoothstep(.5,.6,cl);den*=smoothstep(1.7,2.6,d)*smoothstep(.2,.42,mk.b);float s=(.7+.75*aO.z)*step(fract(aO.w*5.3),den)*(1.-smoothstep(.85,1.,em));float an=aO.w*6.28;mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an));vec2 q=R*position.xz*s;vec3 w=windV(vec3(p.x,0.,p.y),1.,aO.z*5.+position.x*2.);wp=vec4(p.x+q.x+w.x*position.y*.25,hAt(p+q)*.35+hAt(p)*.65+position.y*s,p.y+q.y+w.z*position.y*.25,1.);if(s<.05)wp=vec4(0.,-90.,0.,1.);vN=normalize(vec3((R*normal.xz),normal.y).xzy);vC=vec4(vec3(.8+.5*aO.z),mix(.35,1.,sat(length(position.xz)*1.4)));` }, 4); ferns.layers.enable(1);
  return { near, mid, flowers, ferns, all: [near, mid, flowers, ferns] };
}

/* ---------- дальние горы вокруг других краёв ---------- */
export function mountains(scene, A, o) { // o: h(x,z) высота, snow высота снега, rock/low цвета, S размах
  const S = o.S || 1500, M = o.M || 130, pos = [], nor = [], uv = [], idx = [], ox = A.X0 + A.SIZE / 2, oz = A.Z0 + A.SIZE / 2, hh = o.h, inB = (x, z, e) => x > A.X0 + e && x < A.X0 + A.SIZE - e && z > A.Z0 + e && z < A.Z0 + A.SIZE - e, warp = t => Math.sign(t) * (Math.abs(t) * .3 + .7 * t * t), H = new Float32Array((M + 1) ** 2);
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = ox + warp(i / M * 2 - 1) * S, z = oz + warp(j / M * 2 - 1) * S; let y = hh(x, z); if (inB(x, z, 2)) y -= 3; H[j * (M + 1) + i] = y; pos.push(x, y, z); uv.push(0, 0); }
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const q = j * (M + 1) + i, l = i ? q - 1 : q, r = i < M ? q + 1 : q, d = j ? q - M - 1 : q, u = j < M ? q + M + 1 : q, n = new T.Vector3(-(H[r] - H[l]) / (pos[r * 3] - pos[l * 3]), 1, -(H[u] - H[d]) / (pos[u * 3 + 2] - pos[d * 3 + 2])).normalize(); nor.push(n.x, n.y, n.z); }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const q = j * (M + 1) + i; if ([q, q + 1, q + M + 1, q + M + 2].every(k => inB(pos[k * 3], pos[k * 3 + 2], 8))) continue; idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const V3 = a => val(new T.Vector3(...a)), m = new T.Mesh(g, mat({ rough: .95, uni: { uSn: val(new T.Vector4(o.snow ?? 1e4, o.tree ?? 60, 0, 0)), uMr: V3(o.rock || [.2, .19, .18]), uMl: V3(o.low || [.04, .07, .02]) }, fpars: 'uniform vec4 uSn;uniform vec3 uMr,uMl;' + GC, frag: `vec2 p=vW.xz;float r1=texture2D(uNz,p*.0063+vW.y*.002).r,r2=texture2D(uNz,p*.021+vW.y*.009).g,r3=texture2D(uNz,vec2(p.x+p.y,vW.y*2.2)*.012).r;vec3 dn=vec3(texture2D(uNz,p*.013).r-.5,0.,texture2D(uNz,p*.013+.5).r-.5);float r4=texture2D(uNz,vec2(p.x+p.y*.7,vW.y*1.4)*.043).g,r5=texture2D(uNz,vec2(p.y-p.x*.6,vW.y*1.1)*.13).r;r3=mix(r3,r4*.6+r5*.4,.6);n=normalize(n+dn*1.1+vec3(r4-.5,(r5-.5)*.4,r5-.5)*.9);float st=1.-n.y;float ro0=smoothstep(.22,.42,st+(r2-.5)*.3+smoothstep(uSn.y*.6,uSn.y*1.6,vW.y)*.4);float t=smoothstep(.42,.56,texture2D(uNz,p*.0021).r*.7+texture2D(uNz,p*.011).g*.35);vec3 lo=mix(grassC(p,0.)*1.05,uMl*(.45+1.2*r2),t);a=mix(lo,uMr*(.55+.9*r3)*(.7+.6*r1),ro0);float sn=smoothstep(uSn.x*.8,uSn.x*1.25,vW.y+(r1-.5)*uSn.x*.9)*smoothstep(.62,.34,st+(r3-.5)*.35);a=mix(a,vec3(.75,.81,.92),sn);tr=vec3(0.);` })); m.frustumCulled = false; m.layers.enable(2); m.renderOrder = 3; scene.add(m); return m;
}

/* ---------- речка ---------- */
export function lake(scene, TX, x, z, w, d, k = .35, y = 0) { // стоячая вода: тот же материал, ленивая рябь
  const g = new T.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * k + p.getZ(i) * k * .2, p.getZ(i) * k); const o = new T.Mesh(g, waterMat(TX, 0)); o.position.y = y; o.userData.own = 1; o.renderOrder = 5; o.frustumCulled = false; scene.add(o); return o; }
export function river(scene, TX) {
  const p = [], u = [], n = [], ix = [], R = W.RV; let L = 0; R.forEach((q, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; if (i) L += q.distanceTo(R[i - 1]); for (const s of [-1, 1]) { p.push(q.x - dz / l * s * 12, 0, q.z + dx / l * s * 12); u.push(L, s * 12); n.push(0, 1, 0); } if (i < R.length - 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix);
  const o = new T.Mesh(g, waterMat(TX)); o.position.y = 0; o.renderOrder = 5; o.frustumCulled = false; scene.add(o); return o;
}
function waterMat(TX, foam = 1) {
  const m = mat({ rough: .1, side: T.DoubleSide, uni: { uWN: val(TX.water_n), uRefl: U.uRefl, uReflY: G.uReflY, uReflK: G.uReflK, uSkyT: G.uSkyT, uSkyH: G.uSkyH, uFoam: val(foam) }, fpars: 'uniform sampler2D uWN,uRefl;uniform float uReflY,uReflK;uniform vec3 uSkyT,uSkyH;uniform float uFoam;', frag: '', post: `
vec2 p=vW.xz;float dep=max(0.,-hAt(p));vec2 f=vUv;float L=length(uEye-vW);float t=uT;float mid=smoothstep(.05,.9,dep);
vec3 w1=texture2D(uWN,vec2(f.x*.11+t*.055,f.y*.13)).xyz*2.-1.,w2=texture2D(uWN,vec2(f.x*.23+t*.1,f.y*.27+t*.012)).xyz*2.-1.,w3=texture2D(uWN,vec2(f.x*.61+t*.21,f.y*.7-t*.03)).xyz*2.-1.;
float fr=1./(1.+L*.022);vec2 wv=(w1.xy*.5+w2.xy*.42+w3.xy*.34*fr)*(.16+.12*mid);if(uRain>.01)wv+=ripN(p*2.2)*.5*uRain*fr;vec3 wn=normalize(vec3(wv.x,1.,wv.y));
float F=.02+.98*pow(1.-sat(dot(wn,v)),5.);vec3 rd=reflect(-v,wn);vec3 sky=mix(uSkyH,uSkyT,pow(sat(rd.y),.55));vec2 su=vec2(gl_FragCoord.x*uRes.x,1.-gl_FragCoord.y*uRes.y)+wn.xz*vec2(.16,.3)*(.35+.65*fr);vec3 rc=mix(sky,dec(texture2D(uRefl,su).rgb),uReflK);
float T0=exp(-dep*1.25/max(.25,v.y));vec3 sc=(uSkyA*.55+uSunC*sd*.16)*vec3(.05,.115,.06);vec3 h=normalize(uSun+v);
float s1=sat(dot(wn,h));float gl=pow(s1,420.)*22.+pow(s1,60.)*.28;
vec2 cq=f*vec2(5.,7.)+vec2(t*.9,0.);vec2 ci=floor(cq);float hh=h21(ci);float tw=pow(sat(sin(t*(3.+5.*hh)+hh*40.)),12.);vec2 cf=fract(cq)-.5;float br=pow(sat(dot(normalize(vec3(wv.x*1.4,1.,wv.y*1.4)),h)),22.);gl+=smoothstep(.34,.0,length(cf*vec2(1.,1.4)))*tw*step(.52,hh)*br*34.*smoothstep(90.,8.,L);
float fo=smoothstep(.62,.9,texture2D(uNz,vec2(f.x*.12+t*.06,f.y*.22)).g*.6+texture2D(uNz,vec2(f.x*.5+t*.2,f.y*.6)).g*.5+smoothstep(.22,.0,dep)*.22);fo*=.3*uFoam;
vec3 cw=rc*F+sc*(1.-T0)+uSunC*sd*gl;cw+=lamps(vW,wn,v,.1,0.,1.)*.35;cw=mix(cw,vec3(.8)*(uSkyA+uSunC*sd*.5),fo*.55);A=sat(1.-T0*(1.-F));A=max(A,fo*.55);A*=smoothstep(.0,.07,dep);c=cw/max(A,.02);A=min(A+dot(uSunC,vec3(.33))*sd*gl*.05,1.);` }); m.transparent = true; m.depthWrite = false; m.fragmentShader = m.fragmentShader.replace('gl_FragColor=vec4(enc(fogIt(c,vW)),A)', 'gl_FragColor=vec4(enc(min(fogIt(c,vW),vec3(60.))),A)'); return m;
}

/* ---------- небо ---------- */
export function sky(scene) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, ...G }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.999999;}', fragmentShader: `${LIB}
varying vec3 d;uniform vec3 uSkyT,uSkyH,uMoon;uniform vec4 uCloud;uniform float uStar;
float cl(vec2 p){float a=texture2D(uNz,p*.5).r*.52+texture2D(uNz,p*1.3+.2).r*.27+texture2D(uNz,p*3.1+.5).g*.14+texture2D(uNz,p*7.3).g*.07;return a;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(uSkyH,uSkyT,1.-exp(-y*3.6));float s=sat(dot(v,uSun));c+=uFogS*(pow(s,6.)*.35+pow(s,40.)*.7);vec3 sd=uSunC*(smoothstep(.99955,.9998,s)*9.+pow(s,900.)*1.6);
if(v.y>.0){vec2 p=v.xz/(v.y+.16)*.42+uT*.0022;float k=cl(p),k2=cl(p+uSun.xz*.055);float dn=smoothstep(uCloud.x,uCloud.x+.2,k);float li=sat(.55+(k-k2)*5.);vec3 cc=mix(uSkyA*.95+uFogC*.25,uSunC*.62+uSkyA*.9,li*uCloud.y)+uFogS*pow(s,8.)*.9;float al=dn*smoothstep(.015,.16,v.y)*uCloud.z;c=mix(c,cc,al);sd*=1.-al*.85;
if(uStar>.01){vec3 q=v*160.;vec3 i=floor(q);float h=h21(i.xy+i.z*7.7);float st=step(.9965,h)*smoothstep(.5,.0,length(fract(q)-.5))*(.6+.4*sin(uT*2.+h*900.));c+=st*uStar*(1.-al);float md=sat(dot(v,uMoon));c+=uStar*(1.-al*.9)*(vec3(.75,.85,1.)*smoothstep(.9994,.9997,md)*2.2+vec3(.2,.3,.45)*pow(md,60.)*.35);}}
c+=sd;c=mix(uFogC+uFogS*(pow(s,5.)*.55+pow(s,28.)*.6),c,smoothstep(-.02,.2*uFog.w+.03,v.y)*uCloud.w+(1.-uCloud.w)*smoothstep(-.1,.75,v.y));gl_FragColor=vec4(enc(min(c,vec3(40.))),1.);}` });
  const o = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = 4; o.layers.enable(2); scene.add(o); return o;
}
