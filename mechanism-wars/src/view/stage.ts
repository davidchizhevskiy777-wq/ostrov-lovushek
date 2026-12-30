/** Сцена: рендерер, свет, качество, остров и дальний план. Один цикл отрисовки на всё приложение. */
import * as THREE from 'three';
import type { MapDef } from '../data/types';
import { buildIsland, type IslandView } from '../world/island';
import { dispose } from '../world/kit';
import { Backdrop } from './backdrop';
import { Rig } from './camera';
export type Quality = 'low' | 'mid' | 'high';
export type QualitySet = Quality | 'auto';
const Q: Record<Quality, { pr: number; shadow: number; detail: number; rich: boolean; every: number }> = { low: { pr: 1.25, shadow: 1024, detail: .45, rich: false, every: 3 }, mid: { pr: 1.75, shadow: 2048, detail: .8, rich: true, every: 2 }, high: { pr: 2, shadow: 2048, detail: 1, rich: true, every: 1 } };
export function envTexture(r: THREE.WebGLRenderer): THREE.Texture { // мягкое небо и тёплый отсвет травы вместо файла окружения
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), p = g.getAttribute('position'), c = new Float32Array(p.count * 3), a = new THREE.Color('#BFE6FF'), b = new THREE.Color('#FFFFFF'), d = new THREE.Color('#A9D98A'), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) q.copy(b).lerp(a, Math.min(1, y * 1.4)); else q.copy(b).lerp(d, Math.min(1, -y * 2)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const sun = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6.4) })); sun.position.set(-5, 7, 3); s.add(sun); const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, .035).texture; pm.dispose(); g.dispose(); return t; }
export function setupLights(scene: THREE.Scene): THREE.DirectionalLight { const sun = new THREE.DirectionalLight('#FFF0D2', 2.45), hemi = new THREE.HemisphereLight('#D6EEFF', '#D9E8B8', 1.05); scene.add(sun, sun.target, hemi); return sun; }
export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly rig = new Rig(); readonly world = new THREE.Group(); island: IslandView | null = null; backdrop: Backdrop | null = null; map: MapDef | null = null; private sun: THREE.DirectionalLight;
  quality: Quality = 'high'; setting: QualitySet = 'auto'; still = false; time = 0; private frame = 0; private slow = 0; private fast = 0; ms = 16; draws = 0; tris = 0; shadowDirty = true;
  constructor(readonly canvas: HTMLCanvasElement) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: true }); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.setClearColor('#63BCEB');
    this.scene.environment = envTexture(r); this.scene.environmentIntensity = .3; this.sun = setupLights(this.scene); this.sun.castShadow = true; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .035; this.sun.shadow.radius = 2.5; this.scene.add(this.world);
    const phone = Math.min(innerWidth, innerHeight) < 600, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8; this.quality = mem <= 3 ? 'low' : phone ? 'mid' : 'high';
  }
  restore() { this.scene.environment = envTexture(this.renderer); this.sun.shadow.map = null; this.shadowDirty = true; }
  setQuality(s: QualitySet) { this.setting = s; if (s !== 'auto') this.apply(s); else this.apply(this.quality); }
  private apply(q: Quality) { const ch = q !== this.quality; this.quality = q; this.resize(); if (this.sun.shadow.mapSize.x !== Q[q].shadow) { this.sun.shadow.mapSize.set(Q[q].shadow, Q[q].shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.shadowDirty = true; if (ch && this.map) this.setMap(this.map, true); }
  get detail() { return Q[this.quality]; }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q[this.quality].pr)); this.renderer.setSize(w, h, false); this.rig.resize(w, h); }
  setMap(m: MapDef, force = false) {
    if (!force && this.map && this.map.id === m.id && !!this.map.mirrored === !!m.mirrored) return; if (this.island) dispose(this.island.group); this.backdrop?.dispose(); this.map = m; const q = Q[this.quality];
    this.island = buildIsland(m, q.detail); this.world.add(this.island.group); this.backdrop = new Backdrop(m, q.rich); this.scene.add(this.backdrop.group); this.rig.setMap(m); const cx = m.w / 2, cz = m.h / 2, R = Math.hypot(m.w, m.h) / 2 + 1.5, s = this.sun; s.position.set(cx - 13, 21, cz + 12); s.target.position.set(cx, 0, cz); s.target.updateMatrixWorld(); const c = s.shadow.camera; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 4; c.far = 50; c.updateProjectionMatrix(); this.shadowDirty = true;
  }
  /** Автоматическое качество: устойчивая просадка снижает, долгий запас поднимает. */
  private adapt(dt: number) { this.ms += (dt * 1000 - this.ms) * .05; if (this.setting !== 'auto' || dt > .2) return; if (this.ms > 27) this.slow += dt; else this.slow = Math.max(0, this.slow - dt); if (this.ms < 14) this.fast += dt; else this.fast = 0; if (this.slow > 3 && this.quality !== 'low') { this.slow = 0; this.ms = 18; this.apply(this.quality === 'high' ? 'mid' : 'low'); } }
  render(dt: number) {
    this.time += dt; this.frame++; this.rig.update(dt); this.island?.tick(this.still ? 1 : this.time, dt); this.backdrop?.tick(this.time, dt, this.still); this.backdrop?.parallax(this.rig.cur.x, this.rig.cur.z);
    const r = this.renderer; if (this.shadowDirty || this.frame % Q[this.quality].every === 0) { r.shadowMap.needsUpdate = true; this.shadowDirty = false; } r.info.reset(); r.render(this.scene, this.rig.cam); this.draws = r.info.render.calls; this.tris = r.info.render.triangles; this.adapt(dt);
  }
}
