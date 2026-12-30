// Герой-полурослик: ходьба, бег, сидение, плащ из ткани и фонарь в руке. Здесь же позы, общие для всех жителей.
import * as T from 'three';
import { U, mat, clamp, lerp, sstep } from './core.js';
import { folk } from './folk.js';
import { blend, turn, tick } from './rig.js';
import { Site, lantern } from './build.js';

const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
export const WEAVE = 'float wv=texture2D(uNz,vUv*3.1).g;float th=(.5+.5*sin(vUv.x*420.)*sin(vUv.y*420.))*smoothstep(1.4,.4,fwidth(vUv.y)*420.);a*=.72+.42*wv+.14*th;';
export function person(name, o) { const a = folk(name, o); a.g.updateMatrixWorld(true); a.fit = (a.J.Neck[1] - a.J.Hips[1]) / .57; return a; }
// опустить таз так, чтобы человек любого роста сел ровно на высоту h
const drop = (a, h, k) => { a.bone.Body.position.y -= (a.J.UpperLegL[1] - (h * a.unit + .085 * a.fit)) * k; };
export const POSE = {
  chair: (a, k, t, o) => { drop(a, o.seat ?? .48, k); turn(a, 'UpperLegL', -1.48, .12, 0, k); turn(a, 'UpperLegR', -1.48, -.12, 0, k); turn(a, 'LowerLegL', 1.42, 0, 0, k); turn(a, 'LowerLegR', 1.42, 0, 0, k); turn(a, 'Torso', .08 + Math.sin(t * .9) * .012, 0, 0, k); if (o.arms === 0) return; turn(a, 'UpperArmL', -.42, 0, -.02, k); turn(a, 'UpperArmR', -.42, 0, .02, k); turn(a, 'LowerArmL', -.85, -.4, 0, k); turn(a, 'LowerArmR', -.85, .4, 0, k); turn(a, 'Head', .04, Math.sin(t * .23) * .2, 0, k); },
  ground: (a, k, t, o) => { drop(a, .03, k); turn(a, 'UpperLegL', -1.95, .16, 0, k); turn(a, 'UpperLegR', -1.5, -.16, 0, k); turn(a, 'LowerLegL', 1.75, 0, 0, k); turn(a, 'LowerLegR', .22, 0, 0, k); turn(a, 'Torso', -.06 + Math.sin(t * .8) * .012, 0, 0, k); if (o.arms === 0) return; turn(a, 'UpperArmL', -.75, 0, -.05, k); turn(a, 'LowerArmL', -.6, -.3, 0, k); turn(a, 'UpperArmR', .1, 0, .22, k); turn(a, 'LowerArmR', -.25, .2, 0, k); turn(a, 'Head', .06, Math.sin(t * .2) * .3, 0, k); },
};
export function pose(a, name, k, t, o = {}) { if (k > .001) { a.g.updateMatrixWorld(true); POSE[name](a, k, t, o); } }
const FI = ['Index', 'Middle', 'Ring', 'Pinky'], qa = new T.Quaternion(), qb = new T.Quaternion();
export function grip(a, S, k = 1) { // сжать пальцы: один раз посчитать, дальше просто повторять
  const R = (a.grips ||= {}); if (!R[S]) { a.g.updateMatrixWorld(true); const wp = n => a.bone[n + S].getWorldPosition(V(0, 0, 0)), side = wp('Pinky1').sub(wp('Index1')).normalize(), out = R[S] = [], rot = (n, ax, an) => { const b = a.bone[n + S]; b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(qa); qb.setFromAxisAngle(ax, an); b.quaternion.premultiply(qa.clone().invert().multiply(qb).multiply(qa)); b.updateMatrixWorld(true); out.push([b, b.quaternion.clone()]); }, sg = S === 'L' ? 1 : -1; for (const f of FI) { rot(f + '1', side, sg * 1.05 * k); rot(f + '2', side, sg * 1.35 * k); rot(f + '3', side, sg * .8 * k); } const d = wp('Thumb3').sub(wp('Thumb1')).normalize(), pal = wp('Middle2').sub(wp('Thumb2')).normalize(), ax = d.cross(pal).normalize(); rot('Thumb1', ax, .35 * k); rot('Thumb2', ax, .45 * k); rot('Thumb3', ax, .4 * k); }
  for (const [b, q] of R[S]) b.quaternion.copy(q);
}
export const palm = (a, S, out = V(0, 0, 0)) => { const p = a.bone['Middle2' + S].getWorldPosition(out), q = a.bone['Wrist' + S].getWorldPosition(V(0, 0, 0)), r = a.bone['Thumb2' + S].getWorldPosition(V(0, 0, 0)); return p.lerp(q, .3).lerp(r, .28); };

/* ---------- плащ ---------- */
const NX = 15, NY = 12, mm = new T.Matrix4();
export class Cloak {
  constructor(scene, a, o = {}) {
    this.a = a; this.size(); const n = NX * NY; this.p = Array.from({ length: n }, () => V(0, 0, 0)); this.o = this.p.map(p => p.clone()); const g = this.geo = new T.BufferGeometry(), ix = [], uv = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { uv.push(i / (NX - 1) * 1.6, j / (NY - 1) * 1.3); if (j < NY - 1 && i < NX - 1) { const q = j * NX + i; ix.push(q, q + NX, q + 1, q + 1, q + NX, q + NX + 1); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); const c = new Float32Array(n * 4).fill(1); g.setAttribute('color', new T.BufferAttribute(c, 4)); const base = new T.Color(o.color || '#46552f'); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = (j * NX + i) * 4, k = j > NY - 3 ? .78 : 1; c[q] = base.r * k; c[q + 1] = base.g * k; c[q + 2] = base.b * k; } g.setIndex(ix);
    this.mesh = new T.Mesh(g, o.mat || (Cloak.m ||= mat({ vcol: 1, rough: .95, spec: .015, side: T.DoubleSide, frag: WEAVE, wetK: .35 }))); this.mesh.frustumCulled = false; this.mesh.layers.enable(1); this.mesh.layers.enable(2); this.mesh.userData.depth = this.mesh.material.userData.depth; scene.add(this.mesh); this.rest(); this.reset = 1;
  }
  size() { // мерки снимаем с самого человека: плечи, спина, грудь
    const a = this.a, J = a.J, P = a.mesh.geometry.attributes.position, I = a.mesh.geometry.attributes.skinIndex; let b = 0, f = 0; for (let i = 0; i < P.count; i++) { const k = I.getX(i), y = P.getY(i); if (k < 1 || k > 4 || y > J.Neck[1] - .03 || Math.abs(P.getX(i)) > J.UpperArmL[0]) continue; b = Math.min(b, P.getZ(i)); f = Math.max(f, P.getZ(i)); } const sh = J.UpperArmL[0] + .078 * a.fit; this.d = { yt: J.Neck[1] + .03 * a.fit, sh, b: -b + .022, f: f + .02, neck: .085 * a.fit, z: J.Neck[2], leg: .092 * Math.sqrt(a.fit) + .012 }; this.len = this.d.yt * .74; }
  shape(i, j) { // как плащ висит сам по себе, в осях человека
    const { yt, sh, b, neck, z } = this.d, s = this.a.g.scale.x, t = j / (NY - 1), a = (i / (NX - 1) * 2 - 1) * (2.0 - .3 * t), e = Math.pow(Math.min(1, t * 9), .8), w = .022 * Math.sin(i * 2.4) * t, x = Math.sin(a) * (lerp(neck, sh, e) * (1 + .3 * t) + w), c = Math.cos(a), zz = c > 0 ? -c * (lerp(neck, b + .012, e) * (1 + .55 * t) + w) : -c * lerp(neck, .11, e); return V(x * s, (yt - t * this.len - .03 * this.a.fit * Math.abs(Math.sin(a)) * e * (1 - t)) * s, (zz + z * (1 - e)) * s);
  }
  rest() { this.links = []; const R = this.p.map((_, q) => this.shape(q % NX, q / NX | 0)), L = (a, b, k) => this.links.push([a, b, R[a].distanceTo(R[b]) * 1.01, k]); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (i < NX - 1) L(q, q + 1, 1); if (j < NY - 1) L(q, q + NX, 1); if (i < NX - 1 && j < NY - 1) { L(q, q + NX + 1, .4); L(q + 1, q + NX, .4); } if (j < NY - 2) L(q, q + NX * 2, .25); if (i < NX - 2) L(q, q + 2, .2); } }
  step(dt) {
    const a = this.a, g = a.g, ch = a.bone.Chest, { p, o, d: D } = this; if (!this.bind) { const m = new T.Matrix4().copy(ch.matrixWorld).invert().multiply(g.matrixWorld), S = 1 / g.scale.x; this.bind = Array.from({ length: NX * 2 }, (_, q) => this.shape(q % NX, q / NX | 0).multiplyScalar(S).applyMatrix4(m)); }
    const top = this.bind.map(v => v.clone().applyMatrix4(ch.matrixWorld)); if (this.reset || top[0].distanceTo(p[0]) > 1.5) { for (let q = 0; q < p.length; q++) { p[q].copy(this.shape(q % NX, q / NX | 0)).multiplyScalar(1 / g.scale.x).applyMatrix4(g.matrixWorld); o[q].copy(p[q]); } this.reset = 0; }
    const N = 3, h = Math.min(dt, .034) / N, w = U.uWind.value, tt = U.uT.value, gust = (w.z * (this.indoor ? 0 : 1)) * (.9 + .8 * Math.sin(tt * 1.1) + .5 * Math.sin(tt * 2.7)); const cap = []; const bp = n => a.bone[n].getWorldPosition(V(0, 0, 0)), s = g.scale.x; for (const e of ['L', 'R']) { const u = bp('UpperLeg' + e), l = bp('LowerLeg' + e), f = bp('Foot' + e); cap.push([u, l, D.leg * s], [l, f, D.leg * .85 * s]); const ua = bp('UpperArm' + e), la = bp('LowerArm' + e), wr = bp('Wrist' + e); cap.push([ua, la, .058 * s], [la, wr, .05 * s]); } const hip = bp('Hips'), chs = bp('Chest'); const v = V(0, 0, 0), d = V(0, 0, 0), e = V(0, 0, 0), up = chs.clone().sub(hip), uL = up.lengthSq(), fx = V(1, 0, 0).applyQuaternion(g.quaternion), fz = V(0, 0, 1).applyQuaternion(g.quaternion), rz = (D.b + D.f) / 2 * s, oz = (D.f - D.b) / 2 * s, rx = D.sh * .93 * s;
    const col = (P) => { d.copy(P).sub(hip); const t = clamp(d.dot(up) / uL, -.4, 1.9); d.addScaledVector(up, -t); const x = d.dot(fx), z = d.dot(fz) - oz, X = rx * (t > 1 ? 1 : .86), k = Math.hypot(x / X, z / rz); if (k < 1 && k > 1e-3) { const m = (1 / k - 1); P.addScaledVector(fx, x * m).addScaledVector(fz, z * m); } for (const [A, B, r] of cap) { d.copy(B).sub(A); e.copy(P).sub(A); const q = clamp(e.dot(d) / d.lengthSq()); e.addScaledVector(d, -q); const l = e.length(); if (l < r && l > 1e-4) P.addScaledVector(e, (r - l) / l); } const gy = this.floor(P.x, P.z) + .03; if (P.y < gy) P.y = gy; };
    for (let n = 0; n < N; n++) { const f = (n + 1) / N; for (let q = 0; q < p.length; q++) { const P = p[q], O = o[q]; if (q < NX * 2) { v.copy(top[q]); if (q < NX) { O.copy(P); P.lerp(v, f); continue; } P.lerp(v, .5); } v.copy(P).sub(O).multiplyScalar(.965); O.copy(P); const fl = Math.sin(q * 1.7 + tt * 3) * .4; P.add(v); P.y -= 9.8 * h * h; P.x += (w.x * gust * .9 + fl * .3) * h * h; P.z += (w.y * gust * .9 + fl * .3) * h * h; }
      for (let it = 0; it < 4; it++) { for (const [A, B, L, k] of this.links) { const a1 = p[A], b1 = p[B]; v.copy(b1).sub(a1); const l = v.length(); if (l < 1e-5 || (k < .3 && l > L)) continue; const m = (l - L) / l * k * .5, fa = A < NX ? 0 : 1, fb = B < NX ? 0 : 1; if (!fa && !fb) continue; a1.addScaledVector(v, m * (fb ? fa : fa * 2)); b1.addScaledVector(v, -m * (fa ? fb : fb * 2)); } if (it % 2) for (let q = NX; q < p.length; q++) col(p[q]); } }
    const P = this.geo.attributes.position; for (let q = 0; q < p.length; q++) P.setXYZ(q, p[q].x, p[q].y, p[q].z); P.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
/* ---------- сам герой ---------- */
export class Hero {
  constructor(scene, ground) {
    this.a = person('hero'); scene.add(this.a.g); this.pos = this.a.g.position; this.yaw = PI; this.v = 0; this.cloak = new Cloak(scene, this.a); this.cloak.floor = ground; this.lan = new T.Group(); const s = new Site(); lantern(s, 0, -.12, 0, .7); s.geo('iron', new T.TorusGeometry(.05, .006, 5, 14).translate(0, .035, 0)); s.done(this.lan, [1, 2]); scene.add(this.lan); this.scene = scene; this.sit = 0; this.lamp = 0; this.hand = V(0, 0, 0); this.eye = this.a.J.Head[1] + .075; this.look = 0;
  }
  to(scene) { scene.add(this.a.g, this.cloak.mesh, this.lan); this.cloak.reset = 1; }
  hide(v) { this.a.g.visible = this.cloak.mesh.visible = !v; if (v) this.lan.visible = false; }
  show(first) { for (const m of [this.a.mesh, this.cloak.mesh]) first ? m.layers.disable(0) : m.layers.enable(0); for (const m of this.lan.children) first ? m.layers.disable(0) : m.layers.enable(0); }
  update(dt, v, sit) { // v скорость по земле, м/с; sit {pose, seat}
    const a = this.a, r0 = a.m.r; this.v = lerp(this.v, v, Math.min(1, dt * 9)); const w = clamp(this.v / 1.4), r = clamp((this.v - 2.4) / 1.6); a.g.rotation.y = this.yaw; blend(a, { Idle: 1 - w, Walk: w * (1 - r), Run: w * r }, dt, 9); a.act.Walk.setEffectiveTimeScale(clamp(this.v / (1.62 * r0), .5, 1.85)); a.act.Run.setEffectiveTimeScale(clamp(this.v / (5.2 * r0), .7, 1.4)); tick(a, dt); if (sit) this.how = sit; this.sit = lerp(this.sit, sit ? 1 : 0, Math.min(1, dt * 4.5)); if (this.sit < .004) this.sit = 0; a.g.updateMatrixWorld(true);
    if (this.lamp > .02) { const k = this.lamp * (1 - this.sit); turn(a, 'UpperArmR', -.42, 0, .1, k); turn(a, 'LowerArmR', -.95, 0, 0, k); grip(a, 'R', 1); } if (this.sit) pose(a, this.how.pose, sstep(0, 1, this.sit), U.uT.value, this.how); if (Math.abs(this.look) > .01) turn(a, 'Head', 0, this.look, 0); a.g.updateMatrixWorld(true);
    this.cloak.step(dt); palm(a, 'R', this.hand); this.lan.visible = this.lamp > .02; this.lan.position.copy(this.hand); this.lan.position.y -= .05; this.lan.rotation.set(Math.sin(U.uT.value * 2.3) * .06 * (1 + this.v), this.yaw, Math.sin(U.uT.value * 1.7) * .06 * (1 + this.v)); this.lan.scale.setScalar(.6 + .4 * this.lamp); }
}
