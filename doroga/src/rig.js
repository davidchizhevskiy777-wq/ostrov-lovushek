// Модели людей и зверей: склеиваем все части в одну сетку, красим по вершинам, сглаживаем.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export function loadRig(bin, o = {}) {
  return new Promise((ok, no) => new GLTFLoader().parse(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), '', g => ok(weld(g, o)), no));
}
function weld(g, o) {
  const root = g.scene; root.updateMatrixWorld(true); const bones = [], inv = [], P = [], N = [], C = [], SI = [], SW = [], IX = [], UV = [], kill = [], v = new T.Vector3(), n = new T.Vector3(), idx = b => { const i = bones.indexOf(b); return i < 0 ? (bones.push(b), inv.push(null), bones.length - 1) : i; };
  const ms = []; root.traverse(m => { if (m.isMesh) ms.push(m); }); ms.sort((a, b) => (b.isSkinnedMesh ? 1 : 0) - (a.isSkinnedMesh ? 1 : 0)); const byName = {}; root.traverse(b => byName[b.name] = b);
  for (const m of ms) {
    kill.push(m); if (o.drop && o.drop.test(m.name + ' ' + m.parent.name)) continue; const ge = m.geometry, p = ge.attributes.position, q = ge.attributes.normal, name = m.material.name; let col = o.colors && (o.colors[(/Head/.test(m.name + m.parent.name) ? 'Head/' : '') + name] ?? o.colors[name]); if (col === null) continue; col = col ? new T.Color(col) : m.material.color; let F = new T.Matrix4(), map = null, bi = 0;
    if (m.isSkinnedMesh) { const S = m.skeleton; map = S.bones.map((b, i) => { const k = idx(b); if (!inv[k]) inv[k] = S.boneInverses[i].clone(); return k; }); F.copy(inv[map[0]]).invert().multiply(S.boneInverses[0]).multiply(m.bindMatrix); }
    else { let b = m.parent; while (b && !b.isBone) b = b.parent; bi = idx(b); if (!inv[bi]) { const pb = b.parent, k = bones.indexOf(pb); inv[bi] = k >= 0 && inv[k] ? new T.Matrix4().copy(b.matrixWorld).invert().multiply(pb.matrixWorld).multiply(inv[k]) : b.matrixWorld.clone().invert(); } F.copy(inv[bi]).invert().multiply(b.matrixWorld.clone().invert()).multiply(m.matrixWorld); }
    const NM = new T.Matrix3().getNormalMatrix(F), s0 = P.length / 3, sc = o.shade; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(F); n.fromBufferAttribute(q, i).applyMatrix3(NM).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); UV.push(v.x + v.z * .7, v.y); const k = sc ? sc(v, n, name) : 1; C.push(col.r * k, col.g * k, col.b * k, 1); if (map) { const a = ge.attributes.skinIndex, w = ge.attributes.skinWeight; SI.push(map[a.getX(i)], map[a.getY(i)], map[a.getZ(i)], map[a.getW(i)]); SW.push(w.getX(i), w.getY(i), w.getZ(i), w.getW(i)); } else { SI.push(bi, 0, 0, 0); SW.push(1, 0, 0, 0); } }
    if (ge.index) for (let i = 0; i < ge.index.count; i++) IX.push(s0 + ge.index.getX(i)); else for (let i = 0; i < p.count; i++) IX.push(s0 + i);
  }
  kill.forEach(m => m.parent.remove(m));
  // сгладить нормали там, где грани почти продолжают друг друга
  const M = new Map(), K = 2000, size = new T.Box3(), Q = N.slice(); for (let i = 0; i < P.length; i += 3) { size.expandByPoint(v.set(P[i], P[i + 1], P[i + 2])); const k = Math.round(P[i] * K) + ',' + Math.round(P[i + 1] * K) + ',' + Math.round(P[i + 2] * K); if (!M.has(k)) M.set(k, []); M.get(k).push(i); }
  for (const L of M.values()) for (const i of L) { let x = 0, y = 0, z = 0; for (const j of L) { const d = N[i] * N[j] + N[i + 1] * N[j + 1] + N[i + 2] * N[j + 2]; if (d > (o.crease ?? .1)) { x += N[j]; y += N[j + 1]; z += N[j + 2]; } } const l = Math.hypot(x, y, z) || 1; Q[i] = x / l; Q[i + 1] = y / l; Q[i + 2] = z / l; }
  const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); ge.setAttribute('color', new T.Float32BufferAttribute(C, 4)); ge.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); ge.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); ge.setIndex(IX);
  inv.forEach((m, i) => { if (!m) inv[i] = bones[i].matrixWorld.clone().invert(); }); const mesh = new T.SkinnedMesh(ge, new T.MeshBasicMaterial()); mesh.name = 'skin'; mesh.frustumCulled = false; root.add(mesh); mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4()); return { root, clips: g.animations, size };
}
export function actor(rig, material, layers = [1, 2]) { // живая копия модели
  const root = clone(rig.root), g = new T.Group(); g.add(root); const mesh = root.getObjectByName('skin'); mesh.material = material; mesh.userData.depth = material.userData.depth; for (const l of layers) mesh.layers.enable(l); const mix = new T.AnimationMixer(root), act = {}; for (const c of rig.clips) { const a = act[c.name] = mix.clipAction(c); a.play(); a.setEffectiveWeight(0); } const bone = {}; root.traverse(b => { if (b.isBone || b.name) bone[b.name] = b; }); return { g, root, mesh, mix, act, bone, w: {} };
}
export function blend(a, want, dt, speed = 7) { // плавно перейти к набору весов {Idle:1}
  for (const k in a.act) { const t = want[k] || 0, c = a.w[k] ?? 0, v = c + (t - c) * Math.min(1, dt * speed); a.w[k] = Math.abs(v) < .001 ? 0 : v; a.act[k].setEffectiveWeight(a.w[k]); }
}
const q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), ax = new T.Vector3();
export function turn(a, name, x, y, z, k = 1) { // повернуть кость вокруг осей самого человека (в радианах)
  const b = a.bone[name]; if (!b) return; a.g.getWorldQuaternion(q0); b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(q1); q2.setFromEuler(new T.Euler(x * k, y * k, z * k, 'YXZ')); const w = q0.clone().multiply(q2).multiply(q0.clone().invert()); b.quaternion.premultiply(q1.clone().invert().multiply(w).multiply(q1)); b.updateMatrixWorld(true);
}

export function tick(a, dt) { // шаг анимации: сначала вернуть кости туда, где их оставил аниматор, иначе наши повороты копятся
  if (!a.cl) { a.bs ||= Object.values(a.bone).filter(b => b.isBone); a.cl = a.bs.map(b => [b.position.clone(), b.quaternion.clone()]); } else a.bs.forEach((b, i) => { b.position.copy(a.cl[i][0]); b.quaternion.copy(a.cl[i][1]); });
  a.mix.update(dt); a.bs.forEach((b, i) => { a.cl[i][0].copy(b.position); a.cl[i][1].copy(b.quaternion); });
}
