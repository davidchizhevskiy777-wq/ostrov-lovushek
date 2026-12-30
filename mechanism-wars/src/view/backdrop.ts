/** Дальний план: лагуна с пеной по контуру острова, островки, облака, птицы, шар. */
import * as THREE from 'three';
import type { MapDef } from '../data/types';
import { Rng, hashStr } from '../sim/math';
import { VOID, terrain } from '../sim/terrain';
import { SEA, tree } from '../world/island';
import { Kit, PAL, at, dispose } from '../world/kit';
import { THEMES, type Theme } from '../world/themes';

const MARGIN = 9, RES = 5, MAXD = 6;
/** Поле расстояний до суши: 0 на берегу, 1 на MAXD клетках. */
function shoreField(map: MapDef): { tex: THREE.DataTexture; x: number; z: number; w: number; h: number } {
  const t = terrain(map), W = (t.w + MARGIN * 2) * RES, H = (t.h + MARGIN * 2) * RES, d = new Float32Array(W * H).fill(1e9), S2 = Math.SQRT2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const cx = Math.floor(x / RES) - MARGIN, cy = Math.floor(y / RES) - MARGIN; if (cx >= 0 && cy >= 0 && cx < t.w && cy < t.h) { const c = cy * t.w + cx; if (t.level[c] > VOID && t.surf[c] !== 2) d[y * W + x] = 0; } }
  const go = (x: number, y: number, a: number, b: number, k: number) => { if (a < 0 || b < 0 || a >= W || b >= H) return; const v = d[b * W + a] + k; if (v < d[y * W + x]) d[y * W + x] = v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { go(x, y, x - 1, y, 1); go(x, y, x, y - 1, 1); go(x, y, x - 1, y - 1, S2); go(x, y, x + 1, y - 1, S2); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { go(x, y, x + 1, y, 1); go(x, y, x, y + 1, 1); go(x, y, x + 1, y + 1, S2); go(x, y, x - 1, y + 1, S2); }
  const b = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { const v = Math.min(255, d[i] / RES / MAXD * 255); b[i * 4] = b[i * 4 + 1] = b[i * 4 + 2] = v; b[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(b, W, H); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; return { tex, x: -MARGIN, z: -MARGIN, w: t.w + MARGIN * 2, h: t.h + MARGIN * 2 };
}
const VERT = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `precision highp float; varying vec3 vW; uniform sampler2D uD; uniform vec4 uR; uniform float uT; uniform vec3 uSea,uDeep,uSky,uFoam; uniform vec4 uI[6]; uniform int uN; uniform vec2 uC;
float wob(vec2 p){ return sin(p.x*1.7+uT*.6)*.5+sin(p.y*2.1-uT*.5+p.x*.6)*.5+sin((p.x+p.y)*3.3+uT*.9)*.22; }
float ring(float d,float a,float w,float s){ return smoothstep(w+s,w,abs(d-a)); }
void main(){ vec2 p=vW.xz; vec2 uv=(p-uR.xy)/uR.zw; float d=texture2D(uD,clamp(uv,vec2(.002),vec2(.998))).r*${MAXD.toFixed(1)}; vec2 o=max(max(-uv,uv-1.),0.)*uR.zw; d+=length(o); float sh=texture2D(uD,clamp((p-vec2(1.15,.75)-uR.xy)/uR.zw,vec2(.002),vec2(.998))).r*${MAXD.toFixed(1)};
 for(int i=0;i<6;i++){ if(i>=uN) break; float q=length(p-uI[i].xy)-uI[i].z; d=min(d,max(q,0.)); }
 float w=wob(p)*.12; float dd=d+w; vec3 c=mix(uSea,uDeep,smoothstep(.4,4.2,dd)); c=mix(mix(vec3(1.),uSea,.62),c,smoothstep(.0,1.5,dd)); c=mix(c,uSky,smoothstep(5.,15.,d)*.65); c=mix(c,c*vec3(.80,.90,.96),(1.-smoothstep(.0,.9,sh))*smoothstep(-.1,.2,d)*.8);
 float f=smoothstep(.42,.26,dd); float br=fract(uT*.09+.02*wob(p*.5)); float r1=.55+br*1.35; f=max(f,ring(dd,r1,.035,.04)*(1.-br)*.95); float b2=fract(br+.5); f=max(f,ring(dd,.55+b2*1.35,.028,.035)*(1.-b2)*.7);
 vec2 g=p*1.1+vec2(uT*.12,uT*.05); float sp=smoothstep(.975,.998,sin(g.x*1.9+sin(g.y*1.3)*1.7)*sin(g.y*1.6+sin(g.x*.9)*1.4)); c=mix(c,uFoam,sp*.38*smoothstep(1.6,3.5,d));
 c=mix(c,uFoam,f); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
const lerpGroup = (g: THREE.Object3D, col: string, k: number) => { const c = new THREE.Color(col); g.traverse(o => { const m = o as THREE.Mesh, a = m.geometry?.getAttribute('color') as THREE.BufferAttribute | undefined; if (!a) return; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + (c.r - a.getX(i)) * k, a.getY(i) + (c.g - a.getY(i)) * k, a.getZ(i) + (c.b - a.getZ(i)) * k); }); };
function islet(th: Theme, kind: MapDef['theme'], r: Rng, rad: number, extra: number, sky: string): { g: THREE.Group; spin?: THREE.Object3D } {
  const g = new THREE.Group(), k = new Kit(), top = SEA + 1.35, s = 9; k.cyl(th.soil[1], rad * .96, rad * .84, .62, 0, SEA + .32, 0, { seg: s }).cyl(th.soil[0], rad, rad * .95, .5, 0, SEA + .82, 0, { seg: s }).cyl(th.grass[0], rad * 1.05, rad * 1.04, .28, 0, top - .14, 0, { seg: s + 5, top: th.grass[0] }).cyl(th.grass[1], rad * .8, rad * .92, .1, 0, top + .03, 0, { seg: s + 5 }); for (let i = 0; i < 3; i++) k.ico(th.rock, .16, Math.cos(i * 2.2) * rad * .7, top + .08, Math.sin(i * 2.2) * rad * .7, { s: [1.3, .8, 1] }); g.add(k.mesh(false)); let spin: THREE.Object3D | undefined;
  if (extra === 1) { const m = new Kit().cyl('#FFFDF4', .3, .42, 1.3, 0, .65, 0, { seg: 14 }).cone('#FF7A62', .4, .45, 0, 1.5, 0, { seg: 14 }).box('#8C5A33', .2, .32, .05, 0, .16, .41, { r: .02 }).sph(PAL.brass, .07, 0, 1.18, .36, { seg: 8 }); const mm = at(m.mesh(false), -.1, top, 0); g.add(mm); const b = new Kit(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box('#C98A4F', .05, .95, .03, Math.sin(a) * .48, Math.cos(a) * .48, 0, { rz: -a, r: .01 }).box('#FFFFFF', .2, .7, .015, Math.sin(a) * .55 + Math.cos(a) * .11, Math.cos(a) * .55 - Math.sin(a) * .11, .01, { rz: -a, r: .005 }); } spin = at(b.mesh(false), -.1, top + 1.18, .44); g.add(spin); g.add(at(tree(th, kind, r, .85), rad * .55, top, -.3)); }
  else if (extra === 2) { g.add(at(new Kit().cyl('#C98A4F', .03, .04, 1.3, 0, .65, 0, { seg: 8 }).plate(PAL.coral, [[0, 0], [.55, .16], [0, .34]], .03, 0, .95, 0, { rx: Math.PI / 2 }).sph(PAL.brass, .06, 0, 1.32, 0, { seg: 8 }).mesh(false), rad * .3, top, .1)); g.add(at(tree(th, kind, r, 1), -rad * .42, top, 0)); }
  else { const n = 2 + r.int(2); for (let i = 0; i < n; i++) g.add(at(tree(th, kind, r, .9 + r.next() * .5), Math.cos(i * 2.3 + .5) * rad * .42, top, Math.sin(i * 2.3 + .5) * rad * .42)); }
  lerpGroup(g, sky, .2); g.traverse(o => { o.castShadow = false; }); return { g, spin };
}
export function cloudGeo(r: Rng): THREE.BufferGeometry { const k = new Kit(), n = 5 + r.int(3); for (let i = 0; i < n; i++) { const f = i / (n - 1) - .5, s = .62 + r.next() * .5 - Math.abs(f) * .6; k.ico('#C9E4F5', s, f * 2.9, s * .55 + r.next() * .1, (r.next() - .5) * .7, { top: '#FFFFFF', ao: 0, s: [1.15, .82, 1] }, 3); } return k.geo('matte')!; }

export class Backdrop {
  readonly group = new THREE.Group(); private sea: THREE.Mesh; private mat: THREE.ShaderMaterial; private clouds: { m: THREE.Mesh; v: number; x0: number; lim: number }[] = []; private spins: THREE.Object3D[] = []; private birds: THREE.Group[] = []; private balloon: THREE.Group | null = null; private c: [number, number]; private field: THREE.DataTexture; private cm: THREE.MeshStandardMaterial; private far = new THREE.Group();
  constructor(map: MapDef, rich: boolean) {
    const th = THEMES[map.theme], r = new Rng(hashStr(map.id) ^ 0xC10D), f = shoreField(map), cx = map.w / 2, cz = map.h / 2; this.c = [cx, cz]; this.field = f.tex; const sky = '#8FD0F1';
    // островки по кругу, не ближе безопасного расстояния от игрового
    const rad = Math.hypot(map.w, map.h) / 2, list: THREE.Vector4[] = [], n = rich ? 6 : 4, base = r.next() * 6.28; for (let i = 0; i < n; i++) { const a = base + i / n * Math.PI * 2 + (r.next() - .5) * .4, s = 1.5 + r.next() * .8, R = rad + 4.2 + s + r.next() * 3.5, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, q = islet(th, map.theme, r, s, i === 1 ? 1 : i === 3 ? 2 : 0, sky); at(q.g, x, 0, z).rotation.y = r.next() * .8 - .4; this.far.add(q.g); if (q.spin) this.spins.push(q.spin); list.push(new THREE.Vector4(x, z, s * .86, 0)); } while (list.length < 6) list.push(new THREE.Vector4()); this.group.add(this.far);
    const col = (c: string) => new THREE.Color(c); this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uD: { value: f.tex }, uR: { value: new THREE.Vector4(f.x, f.z, f.w, f.h) }, uT: { value: 0 }, uSea: { value: col(th.sea) }, uDeep: { value: col(th.deep) }, uSky: { value: col('#63BCEB') }, uFoam: { value: col(th.foam) }, uI: { value: list }, uN: { value: n }, uC: { value: new THREE.Vector2(cx, cz) } } });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), this.mat); at(this.sea, cx, SEA, cz); this.group.add(this.sea);
    this.cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#BFE3F7', emissiveIntensity: .12 }); const geos = [cloudGeo(r), cloudGeo(r), cloudGeo(r)];
    for (let i = 0; i < (rich ? 14 : 8); i++) { const m = new THREE.Mesh(geos[i % 3], this.cm), a = i / (rich ? 14 : 8) * 6.28 + r.next() * .4, R = rad + 6 + r.next() * 11, s = .8 + r.next() * .9; at(m, cx + Math.cos(a) * R * 1.15, SEA + .7 + r.next() * .8, cz + Math.sin(a) * R); m.scale.setScalar(s); m.rotation.y = r.next() * .6 - .3; this.group.add(m); this.clouds.push({ m, v: .1 + r.next() * .14, x0: m.position.x, lim: rad + 24 }); }
    if (rich) { const b = new Kit().sph(PAL.coral, .8, 0, 1.9, 0, { s: [1, 1.12, 1], seg: 20, top: '#FF9A7F' }).box('#C98A4F', .42, .3, .42, 0, .35, 0, { r: .05 }).tor('#FFE1A3', .78, .05, 0, 1.8, 0, { rx: Math.PI / 2 }); for (const x of [-.18, .18]) for (const z of [-.18, .18]) b.cyl('#8C5A33', .012, .012, .75, x * 1.5, .82, z * 1.5, { rz: -x * .8, rx: z * .8, seg: 5 }); this.balloon = b.mesh(false); lerpGroup(this.balloon, sky, .16); this.group.add(this.balloon);
      for (let i = 0; i < 3; i++) { const g = new THREE.Group(), w = new Kit().box('#FFFFFF', .34, .03, .13, .17, 0, 0, { r: .012 }), l = w.mesh(false), q = new Kit().box('#FFFFFF', .34, .03, .13, -.17, 0, 0, { r: .012 }).mesh(false); g.add(l, q, new Kit().sph('#FFFFFF', .07, 0, 0, 0, { s: [1, .8, 1.9], seg: 8 }).cone('#FFB13B', .025, .08, 0, 0, -.16, { rx: -Math.PI / 2, seg: 6 }).mesh(false)); g.userData = { l, q, i }; this.birds.push(g); this.group.add(g); } }
  }
  tick(t: number, dt: number, still: boolean) {
    this.mat.uniforms.uT.value = still ? 4 : t; const [cx, cz] = this.c; for (const s of this.spins) s.rotation.z -= dt * (still ? 0 : .8);
    for (const c of this.clouds) { if (!still) c.m.position.x += c.v * dt; if (c.m.position.x > cx + c.lim) c.m.position.x = cx - c.lim; }
    if (this.balloon) { const a = t * .012 + 3.6; at(this.balloon, cx + Math.cos(a) * 21, 1.8 + Math.sin(t * .5) * .3, cz + Math.sin(a) * 21); }
    for (const b of this.birds) { const i = b.userData.i as number, u = (t * .02 + .33) % 1, on = u < .5 && !still; b.visible = on; if (!on) continue; const f = u * 2; at(b, cx - 26 + f * 52 - i * .9, 3 + i * .25, cz - 13 + f * 9 + (i === 1 ? .8 : 0) * 1.1 + i * .4); b.rotation.y = -Math.PI / 2 - .17; const w = Math.sin(t * 9 + i) * .55; (b.userData.l as THREE.Object3D).rotation.z = w; (b.userData.q as THREE.Object3D).rotation.z = -w; }
  }
  /** Лёгкий параллакс дальнего плана за камерой. */
  parallax(x: number, z: number) { this.far.position.set((x - this.c[0]) * .1, 0, (z - this.c[1]) * .1); const l = this.mat.uniforms.uI.value as THREE.Vector4[]; this.far.children.forEach((g, i) => { l[i].x = g.position.x + this.far.position.x; l[i].y = g.position.z + this.far.position.z; }); }
  dispose() { this.field.dispose(); dispose(this.group); this.mat.dispose(); this.cm.dispose(); }
}
