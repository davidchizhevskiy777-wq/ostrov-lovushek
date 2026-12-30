/** Набор скруглённых примитивов: собирает деталь и сливает её в одну-две сетки по материалам. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Mat = 'matte' | 'gloss' | 'metal' | 'jelly' | 'glow';
export const MATS: Record<Mat, THREE.Material> = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .62 }),
  jelly: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: 0, transparent: true, opacity: .8 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
export interface Opt { r?: number; rx?: number; ry?: number; rz?: number; m?: Mat; s?: [number, number, number]; ao?: number; seg?: number; top?: number | string }
const cache = new Map<string, THREE.BufferGeometry>(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c1 = new THREE.Color(), c2 = new THREE.Color();
const base = (key: string, make: () => THREE.BufferGeometry) => { let g = cache.get(key); if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); cache.set(key, g); } return g; };
type Col = number | string;

export class Kit {
  private bag: Partial<Record<Mat, THREE.BufferGeometry[]>> = {};
  add(g: THREE.BufferGeometry, col: Col, x: number, y: number, z: number, o: Opt = {}): this {
    const k = g.index ? g.toNonIndexed() : g.clone(); if (k.getAttribute('uv')) k.deleteAttribute('uv'); q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)); tmp.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(...(o.s ?? [1, 1, 1]))); k.applyMatrix4(tmp);
    k.computeBoundingBox(); const b = k.boundingBox!, pos = k.getAttribute('position'), n = pos.count, col3 = new Float32Array(n * 3), h = Math.max(1e-4, b.max.y - b.min.y), ao = o.ao ?? .1; c1.set(col); if (o.top !== undefined) c2.set(o.top); else c2.copy(c1);
    for (let i = 0; i < n; i++) { const t = (pos.getY(i) - b.min.y) / h, s = 1 - ao * (1 - t) * (1 - t); col3[i * 3] = (c1.r + (c2.r - c1.r) * t) * s; col3[i * 3 + 1] = (c1.g + (c2.g - c1.g) * t) * s; col3[i * 3 + 2] = (c1.b + (c2.b - c1.b) * t) * s; }
    k.setAttribute('color', new THREE.BufferAttribute(col3, 3)); (this.bag[o.m ?? 'matte'] ??= []).push(k); return this;
  }
  box(c: Col, w: number, h: number, d: number, x = 0, y = 0, z = 0, o: Opt = {}) { const r = Math.min(o.r ?? .04, w / 2.02, h / 2.02, d / 2.02), s = o.seg ?? 2; return this.add(base(`b${w},${h},${d},${r},${s}`, () => new RoundedBoxGeometry(w, h, d, s, r)), c, x, y, z, o); }
  cyl(c: Col, r1: number, r2: number, h: number, x = 0, y = 0, z = 0, o: Opt = {}) { const s = o.seg ?? 20; return this.add(base(`c${r1},${r2},${h},${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s)), c, x, y, z, o); }
  /** Цилиндр со скруглённой кромкой. */
  puck(c: Col, r: number, h: number, x = 0, y = 0, z = 0, o: Opt = {}) { const b = Math.min(o.r ?? .03, h / 2, r / 2), s = o.seg ?? 24; return this.add(base(`p${r},${h},${b},${s}`, () => { const p: THREE.Vector2[] = [new THREE.Vector2(0, -h / 2)]; for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + i / 3 * Math.PI / 2; p.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b)); } for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; p.push(new THREE.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b)); } p.push(new THREE.Vector2(0, h / 2)); return new THREE.LatheGeometry(p, s); }), c, x, y, z, o); }
  sph(c: Col, r: number, x = 0, y = 0, z = 0, o: Opt = {}) { const s = o.seg ?? 16; return this.add(base(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, Math.round(s * .7)))), c, x, y, z, { ao: .14, ...o }); }
  dome(c: Col, r: number, x = 0, y = 0, z = 0, o: Opt = {}, cut = Math.PI / 2) { const s = o.seg ?? 22; return this.add(base(`d${r},${s},${cut}`, () => new THREE.SphereGeometry(r, s, 10, 0, Math.PI * 2, 0, cut)), c, x, y, z, o); }
  ico(c: Col, r: number, x = 0, y = 0, z = 0, o: Opt = {}, detail = 1) { return this.add(base(`i${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), c, x, y, z, o); }
  cone(c: Col, r: number, h: number, x = 0, y = 0, z = 0, o: Opt = {}) { const s = o.seg ?? 18; return this.add(base(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)), c, x, y, z, o); }
  tor(c: Col, R: number, r: number, x = 0, y = 0, z = 0, o: Opt = {}, arc = Math.PI * 2) { const s = o.seg ?? 24; return this.add(base(`t${R},${r},${arc},${s}`, () => new THREE.TorusGeometry(R, r, 8, s, arc)), c, x, y, z, o); }
  cap(c: Col, r: number, h: number, x = 0, y = 0, z = 0, o: Opt = {}) { const s = o.seg ?? 12; return this.add(base(`a${r},${h},${s}`, () => new THREE.CapsuleGeometry(r, h, 4, s)), c, x, y, z, o); }
  /** Плоская фигура, выдавленная по оси Z и уложенная на землю (точки в плане X, Z). */
  plate(c: Col, pts: [number, number][], h: number, x = 0, y = 0, z = 0, o: Opt = {}) { const k = `l${h},${pts.join(';')}`; return this.add(base(k, () => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }), c, x, y, z, o); }
  spring(c: Col, R: number, r: number, h: number, turns: number, x = 0, y = 0, z = 0, o: Opt = {}) { return this.add(base(`g${R},${r},${h},${turns}`, () => { const p: THREE.Vector3[] = []; for (let i = 0; i <= turns * 14; i++) { const a = i / 14 * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * R, i / (turns * 14) * h, Math.sin(a) * R)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), turns * 14, r, 6); }), c, x, y, z, o); }
  /** Шестерня в плоскости XY. */
  gear(c: Col, R: number, h: number, teeth: number, x = 0, y = 0, z = 0, o: Opt = {}, depth = .18) { return this.add(base(`e${R},${h},${teeth},${depth}`, () => { const s = new THREE.Shape(); for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, q = i % 4 < 2 ? R : R * (1 - depth), v = new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); i ? s.lineTo(v.x, v.y) : s.moveTo(v.x, v.y); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: R * .03, bevelThickness: R * .03, bevelSegments: 1 }); g.translate(0, 0, -h / 2); return g; }), c, x, y, z, o); }
  geo(m: Mat): THREE.BufferGeometry | null { const l = this.bag[m]; return l?.length ? mergeGeometries(l.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }), false) : null; }
  mesh(shadow = true): THREE.Group { const g = new THREE.Group(); for (const m of Object.keys(this.bag) as Mat[]) { const b = this.geo(m)!, o = new THREE.Mesh(b, MATS[m]); o.castShadow = shadow && m !== 'glow' && m !== 'jelly'; o.receiveShadow = m !== 'glow'; g.add(o); } return g; }
}
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
/** Освобождает геометрию поддерева; общие материалы не трогаем. */
export function dispose(o: THREE.Object3D) { o.traverse(c => { const m = c as THREE.Mesh; m.geometry?.dispose(); const l = m.material ? Array.isArray(m.material) ? m.material : [m.material] : []; for (const k of l) if (!Object.values(MATS).includes(k) && !k.userData.shared) { const t = (k as THREE.MeshBasicMaterial).map; t?.dispose(); k.dispose(); } if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose(); }); o.removeFromParent(); }
export const PAL = {
  wood: '#D9A05B', woodD: '#A86F38', woodL: '#EFC07D', stone: '#C9D3DC', stoneD: '#9FAEBC', stoneL: '#E4EBF0', steel: '#C7D2DB', steelD: '#8FA0AF', dark: '#3B4E61', rubber: '#4A5A6B', red: '#FF4C40', coral: '#FA684F', coralD: '#D63930', teal: '#0DB4A7', tealD: '#098A80', yellow: '#FFBD28', yellowD: '#E59A10', blue: '#268FFA', blueD: '#1B6BC2', violet: '#A579E9', violetD: '#7E55C4', cream: '#FFF6E2', white: '#FFFEFB', green: '#5CCB5F', greenD: '#3EA246', mint: '#73E5C4', pink: '#FF9EBB', brass: '#E8B84A', leather: '#9A5B33', ice: '#CDF1FB', sky: '#8FD8F5',
} as const;
