/** Ортографическая камера: свободная орбита для стройки, сглаженное сопровождение для забега. */
import * as THREE from 'three';
import type { MapDef } from '../data/types';
import { VOID, terrain } from '../sim/terrain';
const D = Math.PI / 180, lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const MIN_TILT = 35 * D, MAX_TILT = 82 * D;
export interface Insets { top: number; bottom: number; left: number; right: number }
export interface Pose { x: number; y: number; z: number; az: number; tilt: number; size: number }
export class Rig {
  readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 220); w = 1; h = 1; inset: Insets = { top: 0, bottom: 0, left: 0, right: 0 };
  /** Текущее и целевое положение. size: видимая высота свободной части экрана в клетках. */
  cur: Pose = { x: 0, y: 0, z: 0, az: 0, tilt: 56 * D, size: 20 }; to: Pose = { ...this.cur }; shake = 0; rate = 7; private map: MapDef | null = null; min = 4; max = 60;
  private glide: { from: Pose; t: number; d: number } | null = null; private pts: THREE.Vector3[] = [];
  readonly right = new THREE.Vector3(1, 0, 0); readonly fwd = new THREE.Vector3(0, 0, -1);
  setMap(m: MapDef) { this.map = m; const t = terrain(m); this.pts = []; for (let c = 0; c < t.level.length; c++) if (t.level[c] > VOID) { const x = c % t.w, z = (c / t.w) | 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.pts.push(new THREE.Vector3(x + a, t.level[c] + (t.surf[c] === 3 ? 1.6 : 0), z + b), new THREE.Vector3(x + a, -1.1, z + b)); } }
  resize(w: number, h: number) { this.w = w; this.h = h; }
  private free() { const i = this.inset; return { w: Math.max(80, this.w - i.left - i.right), h: Math.max(80, this.h - i.top - i.bottom) }; }
  /** Размер и центр, при которых весь остров помещается в свободную часть экрана. */
  fit(az = this.to.az, tilt = this.to.tilt, fill = .9): Pose {
    const m = this.map!, cx = m.w / 2, cz = m.h / 2, f = this.free(), s = Math.sin(tilt), c = Math.cos(tilt), sa = Math.sin(az), ca = Math.cos(az); let l = 1e9, r = -1e9, b = 1e9, t = -1e9;
    for (const p of this.pts) { const dx = p.x - cx, dz = p.z - cz, u = dx * ca - dz * sa, v = -(dx * sa + dz * ca) * s + p.y * c; l = Math.min(l, u); r = Math.max(r, u); b = Math.min(b, v); t = Math.max(t, v); }
    const size = Math.max((t - b) / .97, (r - l) / fill * f.h / f.w); const mu = (l + r) / 2, mv = (t + b) / 2 / s; return { x: cx + mu * ca - mv * sa, y: 0, z: cz - mu * sa - mv * ca, az, tilt, size };
  }
  overview(az = 0, tilt = 57 * D, sec = .7) { this.glideTo(this.fit(az, tilt), sec); }
  glideTo(p: Pose, sec: number) { const d = ((p.az - this.cur.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; this.to = { ...p, az: this.cur.az + d }; this.glide = sec > 0 ? { from: { ...this.cur }, t: 0, d: sec } : null; if (sec <= 0) this.cur = { ...this.to }; }
  snap(p: Pose) { this.glide = null; this.cur = { ...p }; this.to = { ...p }; }
  get gliding() { return !!this.glide; }
  orbit(dx: number, dy: number) { this.glide = null; this.to.az -= dx * .0068; this.to.tilt = Math.max(MIN_TILT, Math.min(MAX_TILT, this.to.tilt + dy * .0052)); }
  zoom(k: number, sx?: number, sy?: number) { this.glide = null; const o = this.to.size, n = Math.max(this.min, Math.min(this.max, o * k)); if (sx !== undefined && sy !== undefined) { const g0 = this.groundOff(sx, sy, o), g1 = this.groundOff(sx, sy, n); this.to.x += g0.x - g1.x; this.to.z += g0.z - g1.z; } this.to.size = n; this.clamp(); }
  pan(dx: number, dy: number) { this.glide = null; const u = this.to.size / this.free().h, s = Math.sin(this.to.tilt), ca = Math.cos(this.to.az), sa = Math.sin(this.to.az), a = -dx * u, b = -dy * u / s; this.to.x += a * ca + b * sa; this.to.z += -a * sa + b * ca; this.clamp(); }
  private groundOff(sx: number, sy: number, size: number) { const f = this.free(), i = this.inset, u = size / f.h, a = (sx - i.left - f.w / 2) * u, b = (sy - i.top - f.h / 2) * u / Math.sin(this.to.tilt), ca = Math.cos(this.to.az), sa = Math.sin(this.to.az); return { x: a * ca + b * sa, z: -a * sa + b * ca }; }
  private clamp() { const m = this.map; if (!m) return; this.to.x = Math.max(-1, Math.min(m.w + 1, this.to.x)); this.to.z = Math.max(-1, Math.min(m.h + 1, this.to.z)); }
  update(dt: number) {
    const c = this.cur, t = this.to;
    if (this.glide) { const g = this.glide; g.t += dt; const f = Math.min(1, g.t / g.d), e = f < .5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2; for (const k of ['x', 'y', 'z', 'az', 'tilt', 'size'] as const) c[k] = lerp(g.from[k], t[k], e); if (f >= 1) this.glide = null; }
    else { const k = 1 - Math.exp(-this.rate * dt), q = 1 - Math.exp(-14 * dt); c.x = lerp(c.x, t.x, k); c.y = lerp(c.y, t.y, k); c.z = lerp(c.z, t.z, k); c.az = lerp(c.az, t.az, q); c.tilt = lerp(c.tilt, t.tilt, q); c.size = lerp(c.size, t.size, q); }
    this.apply();
  }
  apply() {
    const c = this.cur, i = this.inset, f = this.free(), u = c.size / f.h, W = this.w * u, H = this.h * u, cam = this.cam; const ox = (i.right - i.left) / 2 * u, oy = (i.top - i.bottom) / 2 * u; // центр свободной области
    cam.left = -W / 2 + ox; cam.right = W / 2 + ox; cam.top = H / 2 + oy; cam.bottom = -H / 2 + oy; const s = Math.sin(c.tilt), q = Math.cos(c.tilt), sa = Math.sin(c.az), ca = Math.cos(c.az), R = 90; const j = this.shake > 0 ? this.shake * .09 : 0, jx = j ? (Math.sin(performance.now() * .071) * j) : 0, jy = j ? (Math.cos(performance.now() * .093) * j) : 0;
    cam.position.set(c.x + sa * q * R + jx, c.y + s * R + jy, c.z + ca * q * R); cam.up.set(0, 1, 0); cam.lookAt(c.x + jx, c.y + jy, c.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.right.set(ca, 0, -sa); this.fwd.set(-sa, 0, -ca);
  }
  /** Экранная точка в пикселях CSS. */
  project(x: number, y: number, z: number): { x: number; y: number } { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  ray(sx: number, sy: number): THREE.Ray { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(sx / this.w * 2 - 1, 1 - sy / this.h * 2), this.cam); return r.ray; }
  /** Пикселей на клетку. */
  get scale() { return this.free().h / this.cur.size; }
}
