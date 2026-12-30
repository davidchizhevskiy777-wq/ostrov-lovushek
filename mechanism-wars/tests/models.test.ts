import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { ITEMS } from '../src/data/registry';
import { REST, makeModel, type Anim } from '../src/devices/models';
/** Отпечаток формы: число вершин и габариты всех частей. */
const shape = (g: THREE.Object3D) => { let n = 0; g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) n += m.geometry.getAttribute('position').count; }); const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()); return { n, key: [n, ...s.toArray().map(v => v.toFixed(2))].join(), s }; };
/** Положение, поворот, масштаб, видимость и цвет всех узлов. */
const pose = (g: THREE.Object3D) => { const l: string[] = []; g.updateMatrixWorld(true); g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; l.push(o.matrixWorld.elements.map(v => v.toFixed(3)).join() + o.visible + (m?.color?.getHexString?.() ?? '') + (m?.emissiveIntensity ?? '') + (m?.map?.offset?.toArray().join() ?? '')); }); return l.join('|'); };
describe('модели приборов', () => {
  test.each(ITEMS.map(i => [i.id, i.name] as const))('%s «%s»: своя непустая модель', id => { const s = shape(makeModel(id).root); expect(s.n).toBeGreaterThan(20); expect(Math.max(s.s.x, s.s.z)).toBeGreaterThan(.2); expect(Math.max(s.s.x, s.s.z)).toBeLessThan(6); });
  test('пятьдесят разных форм', () => { expect(new Set(ITEMS.map(i => shape(makeModel(i.id).root).key)).size).toBe(50); });
  test.each(ITEMS.filter(i => i.mode !== 'passive').map(i => [i.id] as const))('%s: видимое движение или смена состояния', id => {
    const m = makeModel(id), seen = new Set<string>(), W = 30, A = 40, P = 200; for (let k = 0; k < 120; k++) { const on = k % 60 > 20 ? 1 : 0, a: Anim = { ...REST, c: k * 2, W, A, P, ON: on, OUT: on, IA: on, V: on, T: k, N: k % 4, t: k / 60 * 2, dt: 1 / 30, wired: false }; m.update(a); seen.add(pose(m.root)); } expect(seen.size).toBeGreaterThan(1); });
});
