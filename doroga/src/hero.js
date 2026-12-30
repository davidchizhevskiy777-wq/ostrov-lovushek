// Путник: ходьба, бег, сидение, плащ из ткани и фонарь в руке.
import * as T from 'three';
import { U, mat, clamp, lerp, sstep, rng } from './core.js';
import { TX } from './assets.js';
import { loadRig, actor, blend, turn, tick } from './rig.js';
import { Site, MT, lantern } from './build.js';
import bin from '../assets/hooded_adventurer.glb';

const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
export const WEAVE = 'float wv=texture2D(uNz,vUv*3.1).g;float th=(.5+.5*sin(vUv.x*420.)*sin(vUv.y*420.))*smoothstep(1.4,.4,fwidth(vUv.y)*420.);a*=.72+.42*wv+.14*th;';
const PAL = { Metal: null, Metal_Dark: '#5a5348', Brown2: '#6e5636', Black: '#4b4438', LightBrown: '#6e4c30', DarkBrown: '#7d6a4c', 'Head/DarkBrown': '#4d5836', 'Head/Black': '#22201c', Skin: '#d9a884', Gold: '#a98a4c', White: '#b9b1a2', Brown: '#4a3626' };
const rigs = {}; let body;
export async function people() {
  const mk = (k, c) => loadRig(bin, { drop: /Sword/, crease: .25, colors: { ...PAL, ...c } }).then(r => rigs[k] = r); await Promise.all([mk('hero', {}), mk('guest', { 'Head/DarkBrown': '#2c2f35', White: '#4a3524', LightBrown: '#4a3a30', DarkBrown: '#4c4a46', Black: '#2c2a2a' }), mk('keeper', { 'Head/DarkBrown': null, White: '#7a4a26', LightBrown: '#8d7a5c', DarkBrown: '#b8a888', Black: '#7c3b2a', Brown2: '#5b4630' })]);
  body = mat({ vcol: 1, rough: .92, spec: .02, frag: WEAVE, nk: 1, wetK: .35 });
}
export function person(o = {}) { const a = actor(rigs[o.look || 'hero'], o.mat || body); a.g.scale.setScalar(o.s || 1); a.stick = {}; a.g.updateMatrixWorld(true); for (const s of ['L', 'R']) a.stick[s] = new T.Matrix4().copy(a.bone['LowerLeg' + s].matrixWorld).invert().multiply(a.bone['Foot' + s].matrixWorld); return a; }
const mm = new T.Matrix4(), pp = V(0, 0, 0), qq = new T.Quaternion(), ss = V(0, 0, 0);
function feet(a, k) { for (const s of ['L', 'R']) { const f = a.bone['Foot' + s]; a.bone['LowerLeg' + s].updateWorldMatrix(true, false); f.parent.updateWorldMatrix(true, false); mm.copy(f.parent.matrixWorld).invert().multiply(a.bone['LowerLeg' + s].matrixWorld).multiply(a.stick[s]).decompose(pp, qq, ss); f.position.lerp(pp, k); f.quaternion.slerp(qq, k); f.updateMatrixWorld(true); } }
// позы сидя: chair на лавке, ground на земле у дерева
export const POSE = {
  chair: (a, k, t) => { a.bone.Body.position.y -= .43 * k * a.unit; turn(a, 'UpperLegL', -1.45, .12, 0, k); turn(a, 'UpperLegR', -1.45, -.12, 0, k); turn(a, 'LowerLegL', 1.4, 0, 0, k); turn(a, 'LowerLegR', 1.4, 0, 0, k); feet(a, k); turn(a, 'Torso', .1 + Math.sin(t * .9) * .012, 0, 0, k); turn(a, 'UpperArmL', -.5, 0, -.1, k); turn(a, 'UpperArmR', -.5, 0, .1, k); turn(a, 'LowerArmL', -.75, -.35, 0, k); turn(a, 'LowerArmR', -.75, .35, 0, k); turn(a, 'Head', .06, Math.sin(t * .23) * .22, 0, k); },
  ground: (a, k, t) => { a.bone.Body.position.y -= .8 * k * a.unit; turn(a, 'UpperLegL', -1.95, .12, 0, k); turn(a, 'UpperLegR', -1.5, -.16, 0, k); turn(a, 'LowerLegL', 1.75, 0, 0, k); turn(a, 'LowerLegR', .22, 0, 0, k); feet(a, k); turn(a, 'Torso', .1 + Math.sin(t * .8) * .012, 0, 0, k); turn(a, 'UpperArmL', -.7, 0, -.1, k); turn(a, 'LowerArmL', -.55, -.35, 0, k); turn(a, 'UpperArmR', -.28, 0, .16, k); turn(a, 'LowerArmR', -.4, .2, 0, k); turn(a, 'Head', .02, Math.sin(t * .2) * .3, 0, k); },
};
export function pose(a, name, k, t) { if (k > .001) { a.unit ??= 1 / a.bone.Body.parent.getWorldScale(V(0, 0, 0)).x; a.g.updateMatrixWorld(true); POSE[name](a, k, t); } }

/* ---------- плащ ---------- */
const NX = 15, NY = 12;
export class Cloak {
  constructor(scene, a, o = {}) {
    this.a = a; const n = NX * NY; this.p = Array.from({ length: n }, () => V(0, 0, 0)); this.o = this.p.map(p => p.clone()); this.top = []; const g = this.geo = new T.BufferGeometry(), ix = [], uv = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { uv.push(i / (NX - 1) * 1.6, j / (NY - 1) * 1.3); if (j < NY - 1 && i < NX - 1) { const q = j * NX + i; ix.push(q, q + NX, q + 1, q + 1, q + NX, q + NX + 1); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); const c = new Float32Array(n * 4).fill(1); g.setAttribute('color', new T.BufferAttribute(c, 4)); const base = new T.Color(o.color || '#485432'); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = (j * NX + i) * 4, k = j > NY - 3 ? .78 : 1; c[q] = base.r * k; c[q + 1] = base.g * k; c[q + 2] = base.b * k; } g.setIndex(ix);
    this.mesh = new T.Mesh(g, o.mat || (Cloak.m ||= mat({ vcol: 1, rough: .95, spec: .015, side: T.DoubleSide, frag: WEAVE, wetK: .35 }))); this.mesh.frustumCulled = false; this.mesh.layers.enable(1); this.mesh.layers.enable(2); this.mesh.userData.depth = this.mesh.material.userData.depth; scene.add(this.mesh); this.len = o.len || 1.12; this.rest(); this.reset = 1;
  }
  shape(i, j) { // как плащ висит сам по себе, в осях человека
    const s = this.a.g.scale.x, t = j / (NY - 1), a = (i / (NX - 1) * 2 - 1) * (2.05 - .25 * t), R = lerp(.105, .225, Math.min(1, t * 11)) + .17 * t + .022 * Math.sin(i * 2.4) * t; return V(Math.sin(a) * R * 1.12 * s, (1.525 - t * this.len - .05 * Math.abs(Math.sin(a)) * Math.min(1, t * 8) * (1 - t)) * s, (-Math.cos(a) * R * .95 - .015) * s);
  }
  rest() { this.links = []; const R = this.p.map((_, q) => this.shape(q % NX, q / NX | 0)), L = (a, b, k) => this.links.push([a, b, R[a].distanceTo(R[b]) * 1.01, k]); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (i < NX - 1) L(q, q + 1, 1); if (j < NY - 1) L(q, q + NX, 1); if (i < NX - 1 && j < NY - 1) { L(q, q + NX + 1, .4); L(q + 1, q + NX, .4); } if (j < NY - 2) L(q, q + NX * 2, .25); if (i < NX - 2) L(q, q + 2, .2); } }
  step(dt, sit = 0) {
    const a = this.a, g = a.g, ch = a.bone.Chest, inv = mm.copy(g.matrixWorld).invert(), { p, o } = this; if (!this.bind) { const m = new T.Matrix4().copy(ch.matrixWorld).invert().multiply(g.matrixWorld), S = 1 / g.scale.x; this.bind = Array.from({ length: NX * 2 }, (_, q) => this.shape(q % NX, q / NX | 0).multiplyScalar(S).applyMatrix4(m)); }
    const top = this.bind.map(v => v.clone().applyMatrix4(ch.matrixWorld)); if (this.reset || top[0].distanceTo(p[0]) > 1.5) { for (let q = 0; q < p.length; q++) { p[q].copy(this.shape(q % NX, q / NX | 0)).multiplyScalar(1 / g.scale.x).applyMatrix4(g.matrixWorld); o[q].copy(p[q]); } this.reset = 0; }
    const N = 3, h = Math.min(dt, .034) / N, w = U.uWind.value, tt = U.uT.value, gust = (w.z * (this.indoor ? 0 : 1)) * (.9 + .8 * Math.sin(tt * 1.1) + .5 * Math.sin(tt * 2.7)); const cap = []; const bp = n => a.bone[n].getWorldPosition(V(0, 0, 0)), s = g.scale.x; for (const e of ['L', 'R']) { const u = bp('UpperLeg' + e), l = bp('LowerLeg' + e), f = bp('Foot' + e); cap.push([u, l, .115 * s], [l, f, .09 * s]); const ua = bp('UpperArm' + e), la = bp('LowerArm' + e), wr = bp('Wrist' + e); cap.push([ua, la, .06 * s], [la, wr, .055 * s]); } const hip = bp('Hips'), chs = bp('Chest'); const v = V(0, 0, 0), d = V(0, 0, 0), e = V(0, 0, 0), up = chs.clone().sub(hip), uL = up.lengthSq(), fx = V(1, 0, 0).applyQuaternion(g.quaternion), fz = V(0, 0, 1).applyQuaternion(g.quaternion);
    const col = (P) => { d.copy(P).sub(hip); const t = clamp(d.dot(up) / uL, -.15, 1.35); d.addScaledVector(up, -t); const x = d.dot(fx), z = d.dot(fz), rx = (.2 + (t > .7 ? .035 : 0)) * s, rz = (.155) * s, k = Math.hypot(x / rx, z / rz); if (k < 1 && k > 1e-3) { const m = (1 / k - 1); P.addScaledVector(fx, x * m).addScaledVector(fz, z * m); } for (const [A, B, r] of cap) { d.copy(B).sub(A); e.copy(P).sub(A); const q = clamp(e.dot(d) / d.lengthSq()); e.addScaledVector(d, -q); const l = e.length(); if (l < r && l > 1e-4) P.addScaledVector(e, (r - l) / l); } const gy = this.floor(P.x, P.z) + .03; if (P.y < gy) P.y = gy; };
    for (let n = 0; n < N; n++) { const f = (n + 1) / N; for (let q = 0; q < p.length; q++) { const P = p[q], O = o[q]; if (q < NX * 2) { v.copy(top[q]); if (q < NX) { O.copy(P); P.lerp(v, f); continue; } P.lerp(v, .5); } v.copy(P).sub(O).multiplyScalar(.965); O.copy(P); const fl = Math.sin(q * 1.7 + tt * 3) * .4; P.add(v); P.y -= 9.8 * h * h; P.x += (w.x * gust * .9 + fl * .3) * h * h; P.z += (w.y * gust * .9 + fl * .3) * h * h; }
      for (let it = 0; it < 4; it++) { for (const [A, B, L, k] of this.links) { const a1 = p[A], b1 = p[B]; v.copy(b1).sub(a1); const l = v.length(); if (l < 1e-5 || (k < .3 && l > L)) continue; const m = (l - L) / l * k * .5, fa = A < NX ? 0 : 1, fb = B < NX ? 0 : 1; if (!fa && !fb) continue; a1.addScaledVector(v, m * (fb ? fa : fa * 2)); b1.addScaledVector(v, -m * (fa ? fb : fb * 2)); } if (it % 2) for (let q = NX; q < p.length; q++) col(p[q]); } }
    const P = this.geo.attributes.position; for (let q = 0; q < p.length; q++) P.setXYZ(q, p[q].x, p[q].y, p[q].z); P.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
/* ---------- сам герой ---------- */
export class Hero {
  constructor(scene, ground) {
    this.a = person({ s: .96 }); scene.add(this.a.g); this.pos = this.a.g.position; this.yaw = PI; this.v = 0; this.cloak = new Cloak(scene, this.a); this.cloak.floor = ground; this.lan = new T.Group(); const s = new Site(); lantern(s, 0, -.12, 0, .8); s.geo('iron', new T.TorusGeometry(.05, .006, 5, 14).translate(0, .045, 0)); s.done(this.lan, [1, 2]); scene.add(this.lan); this.scene = scene; this.sit = 0; this.lamp = 0; this.sw = V(0, 0, 0); this.swv = V(0, 0, 0); this.ph = 0;
  }
  to(scene) { scene.add(this.a.g, this.cloak.mesh, this.lan); this.cloak.reset = 1; }
  hide(v) { this.a.g.visible = this.cloak.mesh.visible = !v; if (v) this.lan.visible = false; }
  show(first) { for (const m of [this.a.mesh, this.cloak.mesh]) first ? m.layers.disable(0) : m.layers.enable(0); for (const m of this.lan.children) first ? m.layers.disable(0) : m.layers.enable(0); }
  update(dt, v, sitName) { // v скорость по земле, м/с
    const a = this.a; this.v = lerp(this.v, v, Math.min(1, dt * 9)); const w = clamp(this.v / 1.5), r = clamp((this.v - 2.5) / 1.9); a.g.rotation.y = this.yaw; blend(a, { Idle_Neutral: 1 - w, Walk: w * (1 - r), Run: w * r }, dt, 9); a.act.Walk.setEffectiveTimeScale(clamp(this.v / 1.45, .5, 1.75)); a.act.Run.setEffectiveTimeScale(clamp(this.v / 4.6, .7, 1.25)); tick(a, dt); this.sitName = sitName || this.sitName; this.sit = lerp(this.sit, sitName ? 1 : 0, Math.min(1, dt * 4.5)); if (this.sit < .004) this.sit = 0; a.g.updateMatrixWorld(true);
    if (this.lamp > .02) { const k = this.lamp * (1 - this.sit); turn(a, 'UpperArmR', -.28, 0, .12, k); turn(a, 'LowerArmR', -.85, 0, 0, k); } if (this.sit) pose(a, this.sitName, sstep(0, 1, this.sit), U.uT.value); a.g.updateMatrixWorld(true);
    this.cloak.step(dt, this.sit); const h = a.bone.Middle1R || a.bone.WristR, p = h.getWorldPosition(V(0, 0, 0)); this.lan.visible = this.lamp > .02; this.lan.position.copy(p); this.lan.rotation.set(Math.sin(U.uT.value * 2.3) * .06 * (1 + this.v), this.yaw, Math.sin(U.uT.value * 1.7) * .06 * (1 + this.v)); this.lan.scale.setScalar(.6 + .4 * this.lamp); this.hand = p; }
}
