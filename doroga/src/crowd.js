// Жители: стоят, сидят, ходят, работают, смотрят на героя и отвечают парой слов.
import * as T from 'three';
import { U, clamp, lerp, sstep } from './core.js';
import { person, pose, grip, palm, Cloak } from './hero.js';
import { blend, turn, tick } from './rig.js';
import { Site, mug, lantern } from './build.js';

const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), v0 = V(0, 0, 0), m0 = new T.Matrix4(), m1 = new T.Matrix4(), q0 = new T.Quaternion(), S1 = V(1, 1, 1);
/* ---------- вещи в руках: начало координат там, где ладонь ---------- */
const flat = (s, k, pts, th, z = 0, o = {}) => { // плоская кованая деталь из точек контура
  const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); s.geo(k, new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * .8, bevelSize: th * .7, bevelSegments: 1 }).translate(0, 0, -th / 2 + z), o); };
const PROPS = {
  halberd: (s, h) => { s.beam('wood', [0, -h, 0], [0, 1.25, 0], .032); flat(s, 'steel', [[.02, .95], [.2, .9], [.27, 1.05], [.2, 1.2], [.02, 1.14]], .008); flat(s, 'steel', [[-.02, .98], [-.16, 1.02], [-.02, 1.1]], .008); s.lathe('steel', 0, 1.2, 0, [[.022, 0], [.026, .06], [.014, .1], [.02, .2], [0, .44]], 6); s.box('steel', 0, 1.05, 0, .045, .26, .045); s.lathe('steel', 0, -h, 0, [[0, 0], [.02, .08], [.018, .12]], 6); },
  spear: (s, h) => { s.beam('wood', [0, -h, 0], [0, 1.1, 0], .03); s.lathe('steel', 0, 1.08, 0, [[.02, 0], [.022, .08], [.042, .16], [.03, .26], [0, .42]], 4); s.cyl('cloth', 0, 1.0, 0, .024, .03, .08, 8, { c: [.35, .06, .04] }); },
  staff: (s, h) => { s.beam('wood', [0, -h, 0], [.02, .25, 0], .036); s.beam('wood', [.02, .24, 0], [-.01, .62, .01], .04); s.geo('wood', new T.TorusGeometry(.075, .018, 6, 14, 4.6).rotateZ(-.6).translate(.03, .68, .01), { c: [.8, .7, .6] }); },
  torch: s => { s.beam('wood', [0, -.18, 0], [0, .3, 0], .035); s.lathe('ember', 0, .28, 0, [[.03, 0], [.05, .05], [.052, .13], [.03, .17], [0, .18]], 9); },
  mug: s => { s.at(0, -.05, .03, 0, 0, 0, .85); mug(s, 0, 0, 0); s.reset(); },
  hammer: s => { s.beam('wood', [0, -.12, 0], [0, .36, 0], .032); s.box('iron', 0, .38, 0, .09, .1, .2); },
  axe: (s, h) => { s.beam('wood', [0, -h, 0], [0, .42, 0], .038); for (const e of [-1, 1]) flat(s, 'steel', [[e * .02, .24], [e * .1, .17], [e * .155, .2], [e * .17, .31], [e * .145, .42], [e * .09, .44], [e * .02, .37]].sort(() => 0), .01); s.box('steel', 0, .28, 0, .05, .2, .06); },
  pipe: s => { s.beam('wood', [0, .02, .02], [0, .055, .2], .012); s.lathe('wood', 0, -.02, .02, [[0, 0], [.02, .005], [.024, .03], [.02, .05], [.015, .045], [0, .03]], 10, { c: [.7, .45, .3] }); },
  lamp: s => { lantern(s, 0, -.17, 0, .8); s.geo('iron', new T.TorusGeometry(.05, .006, 5, 14).translate(0, -.015, 0)); },
  bow: s => { const P = []; for (let i = 0; i <= 12; i++) { const t = i / 6 - 1; P.push([0, t * .72, .16 * (1 - t * t) - .16 + (Math.abs(t) > .82 ? (Math.abs(t) - .82) * .4 : 0)]); } for (let i = 0; i < 12; i++) s.beam('wood', P[i], P[i + 1], .028 - Math.abs(i - 5.5) * .0022, .02, { c: [1.2, 1, .8] }); s.beam('cloth', P[0], P[12], .004, .004, { c: [.8, .78, .7] }); },
  spit: s => { s.beam('wood', [0, 0, -.1], [0, .12, .75], .014); s.geo('plain', new T.SphereGeometry(1, 10, 8).scale(.04, .035, .08).translate(0, .11, .66), { c: [.3, .13, .05] }); },
};
export function prop(k, h = 1) { const s = new Site(), g = new T.Group(); PROPS[k](s, h); s.done(g, [1]); return g; }
/* ---------- что делают руки. Каждая поза получает a, t, силу k и самого жителя ---------- */
const arm = (a, S, x, y, z, bx, by = 0, k = 1) => { const e = S === 'L' ? 1 : -1; turn(a, 'UpperArm' + S, x, y * e, z * e, k); turn(a, 'LowerArm' + S, bx, by * e, 0, k); };
export const DO = {
  none: () => { },
  guard: a => { arm(a, 'R', -.32, 0, .16, -1.12, .1); grip(a, 'R'); }, // древко рядом
  staff: a => { arm(a, 'R', -.5, 0, .12, -1.0, .05); grip(a, 'R'); },
  carry: a => { arm(a, 'R', -.4, 0, .1, -.95); grip(a, 'R'); }, // фонарь, факел
  axe: a => { arm(a, 'R', -.55, .1, .02, -.7, -.45); arm(a, 'L', -.55, .1, .02, -.7, -.45); grip(a, 'R'); grip(a, 'L'); },
  hips: a => { arm(a, 'L', .32, 0, .5, -.78, -1.45); arm(a, 'R', .32, 0, .5, -.78, -1.45); grip(a, 'L', .5); grip(a, 'R', .5); },
  fold: a => { arm(a, 'L', -.52, 0, .02, -1.12, -1.15); arm(a, 'R', -.42, 0, .02, -.98, -1.15); grip(a, 'L', .4); grip(a, 'R', .4); },
  wipe: (a, t) => { const w = Math.sin(t * 2.6); arm(a, 'R', -.72 + w * .05, 0, .02, -.95, -.5 + w * .18); arm(a, 'L', -.4, 0, .05, -1.0, -.6); grip(a, 'L', .8); },
  hammer: (a, t) => { const f = (t * .72) % 1, up = f < .55 ? sstep(0, .5, f) : 1 - sstep(.55, .66, f); turn(a, 'Torso', .22 - up * .12, -.12 * up, 0); arm(a, 'R', -.55 - up * 1.35, 0, .06, -.75 - up * .75, 0); arm(a, 'L', -.75, 0, 0, -.75, -.3); grip(a, 'R'); grip(a, 'L', .8); },
  drum: (a, t) => { const w = s => { const f = (t * 1.05 + s) % 1; return f < .7 ? sstep(0, .6, f) : 1 - sstep(.7, .8, f); }; turn(a, 'Torso', .16, 0, 0); for (const [S, p] of [['L', 0], ['R', .5]]) { const u = w(p); arm(a, S, -.5 - u * .75, 0, .1, -.95 - u * .4, -.25); grip(a, S); } },
  drink: (a, t, o) => { const f = ((t + o.ph * 7) % o.every) / 3.4, k = f < 1 ? sstep(0, .3, f) * (1 - sstep(.72, 1, f)) : 0; arm(a, 'L', -.46, 0, .03, -1.0, -.6); arm(a, 'R', lerp(-.5, -.95, k), lerp(0, -.62, k), lerp(.03, .05, k), lerp(-.98, -1.62, k), lerp(-.25, -.75, k)); grip(a, 'R', .92); turn(a, 'Head', -.14 * k, 0, 0); },
  table: a => { arm(a, 'L', -.46, 0, .03, -1.0, -.7); arm(a, 'R', -.5, 0, .03, -.98, -.6); },
  eat: (a, t, o) => { const f = ((t + o.ph * 5) % 5) / 2.6, k = f < 1 ? sstep(0, .35, f) * (1 - sstep(.65, 1, f)) : 0; arm(a, 'L', -.46, 0, .02, -1.0, -.6); arm(a, 'R', lerp(-.5, -.8, k), lerp(0, -.62, k), .03, lerp(-1.0, -1.85, k), lerp(-.35, -.8, k)); grip(a, 'R', .8); },
  roast: a => { arm(a, 'R', -.62, 0, .02, -.6, -.15); arm(a, 'L', -.5, 0, .04, -.95, -.6); grip(a, 'R'); },
  pipe: (a, t, o) => { const f = ((t + o.ph * 6) % 11) / 5, k = f < 1 ? sstep(0, .25, f) * (1 - sstep(.75, 1, f)) : 0; arm(a, 'R', lerp(-.35, -.85, k), lerp(0, -.62, k), .04, lerp(-1.15, -1.75, k), lerp(-.35, -.8, k)); arm(a, 'L', -.35, 0, .02, -.95, -.5); grip(a, 'R', .75); },
  speak: (a, t) => { const w = Math.sin(t * 1.3), u = Math.sin(t * 2.1 + 1); arm(a, 'R', -.35 - .12 * w, 0, .05, -1.15 - .25 * u, -.1); arm(a, 'L', -.12, 0, .03, -.45 - .15 * w); },
  kneel: a => { },
  lute: (a, t) => { arm(a, 'L', -.55, .0, .35, -1.35, .15); arm(a, 'R', -.35, 0, .12, -1.35, -.75 + Math.sin(t * 9) * .06); grip(a, 'L', .7); grip(a, 'R', .5); },
};
let voice = null; export const onVoice = f => voice = f;
export class Crowd {
  constructor(scene) { this.scene = scene; this.list = []; this.on = null; }
  // o: {n имя, say фразы, do поза рук, sit высота сиденья, ground, prop, h длина древка ниже ладони, walk точки, v скорость, s, col, cloak}
  add(who, x, y, z, yaw, o = {}) {
    const a = person(who, { s: o.s, col: o.col }); a.g.position.set(x, y, z); a.g.rotation.y = yaw; this.scene.add(a.g); const N = { a, who, x, y, z, yaw, yaw0: yaw, o, ph: (this.list.length * .377) % 1, every: 7 + (this.list.length * 2.3) % 5, look: 0, lookY: 0, k: 0, say: 0, tk: 0, top: a.J.Head[1] * (o.s || 1), v: 0, i: 0, skip: 0 };
    blend(a, { [o.idle || (!o.do ? 'Stand' : 'Idle')]: 1 }, 1, 99); tick(a, N.ph * 3); if (o.prop) { N.p = prop(o.prop, o.h ?? 1); N.fix = 1; } if (o.cloak) { N.ck = new Cloak(this.scene, a, { color: o.cloak }); N.ck.indoor = o.in; N.ck.floor = () => y + (o.sit || 0); } this.list.push(N); return N;
  }
  update(dt, t, hero, eye, floor) { // раз в кадр
    let best = null, bd = 9; const hp = hero.pos;
    for (const N of this.list) {
      const { a, o } = N, g = a.g, p = g.position, far = Math.hypot(p.x - eye.x, p.z - eye.z), vis = far < (o.far || 75) && (far > .75 || eye.y > p.y + N.top + .3); if (g.visible !== vis) { g.visible = vis; if (N.ck) N.ck.mesh.visible = vis; } if (!vis && !o.walk) continue;
      N.skip += dt; if (far > 26 && (N.fr = (N.fr || 0) + 1) % (far > 45 ? 4 : 2)) continue; const d = N.skip; N.skip = 0;
      const dx = hp.x - p.x, dz = hp.z - p.z, hd = Math.hypot(dx, dz), talk = N.tk > 0; if (talk) N.tk -= d;
      if (o.walk) { let v = o.v || 1.05; const w = o.walk[N.i], ex = w[0] - p.x, ez = w[1] - p.z; if (Math.hypot(ex, ez) < .5) N.i = (N.i + 1) % o.walk.length; if (hd < 1.7 || talk) v = 0; N.v = lerp(N.v, v, Math.min(1, d * 5)); N.yaw += clamp(ang((v ? Math.atan2(ex, ez) : Math.atan2(dx, dz)) - N.yaw), -1, 1) * Math.min(1, d * 3.2); p.x += Math.sin(N.yaw) * N.v * d; p.z += Math.cos(N.yaw) * N.v * d; if (floor) p.y = lerp(p.y, floor(p.x, p.z), Math.min(1, d * 12)); g.rotation.y = N.yaw; const kw = clamp(N.v / .8); blend(a, { Walk: kw, Idle: 1 - kw }, d, 8); a.act.Walk.setEffectiveTimeScale(clamp(N.v / (1.62 * a.m.r * (o.s || 1)), .5, 1.7)); }
      else if (talk && !o.sit && !o.ground && !o.still) { N.yaw += clamp(ang(Math.atan2(dx, dz) - N.yaw), -1, 1) * Math.min(1, d * 2.6); g.rotation.y = N.yaw; } else if (N.yaw !== N.yaw0) { N.yaw += ang(N.yaw0 - N.yaw) * Math.min(1, d * 1.5); g.rotation.y = N.yaw; }
      tick(a, d); if (!vis) continue; g.updateMatrixWorld(true); if (o.sit != null) pose(a, 'chair', 1, t * .8 + N.ph * 9, { seat: o.sit, arms: o.do ? 0 : 1 }); else if (o.ground) pose(a, 'ground', 1, t * .8 + N.ph * 9, { arms: o.do ? 0 : 1 }); if (o.sit != null || o.ground) a.g.updateMatrixWorld(true); (DO[o.do] || DO.none)(a, t, N);
      // взгляд: на героя, если он рядом, иначе по сторонам
      const see = clamp((5.2 - hd) / 1.6), yw = ang(Math.atan2(dx, dz) - N.yaw), ok = Math.abs(yw) < 1.75 ? 1 : 0, py = Math.atan2((hero.eye || 1.3) + hp.y - (p.y + N.top - (o.sit != null ? N.top - o.sit - .75 * a.fit : 0)), Math.max(.6, hd)); N.look = lerp(N.look, see * ok * clamp(yw, -1.05, 1.05) + (1 - see * ok) * Math.sin(t * .31 + N.ph * 20) * .35, Math.min(1, d * 3)); N.lookY = lerp(N.lookY, -see * ok * clamp(py, -.5, .5), Math.min(1, d * 3)); turn(a, 'Neck', N.lookY * .35, N.look * .35, 0); turn(a, 'Head', N.lookY * .65 + (talk ? Math.sin(t * 6.1) * .035 : 0), N.look * .65, 0);
      if (talk && a.bone.Jaw) turn(a, 'Jaw', Math.max(0, Math.sin(t * 13) * .6 + Math.sin(t * 21.7) * .5) * .2 * clamp(N.tk * 2), 0, 0); a.g.updateMatrixWorld(true);
      if (N.fix) { N.fix = 0; const b = a.bone.WristR; palm(a, 'R', v0); q0.setFromEuler(new T.Euler(o.px || 0, N.yaw + (o.py || 0), o.pz || 0, 'YXZ')); m0.compose(v0, q0, S1.set(1, 1, 1)); m1.copy(b.matrixWorld).invert().multiply(m0).decompose(N.p.position, N.p.quaternion, N.p.scale); b.add(N.p); N.p.updateMatrixWorld(true); }
      if (N.ck) N.ck.step(d); if (o.tick) o.tick(N, t);
      if (o.say && hd < 2.3 && hd < bd) { const f = Math.abs(ang(Math.atan2(-dx, -dz) - hero.yaw)); if (f < 1.25 || hd < 1.2) { best = N; bd = hd; } }
    }
    this.on = best; return best;
  }
  push(p, r) { for (const N of this.list) if (N.o.walk) { const q = N.a.g.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), m = r + .3; if (d < m && d > 1e-4) { p.x = q.x + dx / d * m; p.z = q.z + dz / d * m; } } }
  talk(N) { const L = N.o.say, s = L[N.say++ % L.length]; N.tk = clamp(1.2 + s.length * .055, 2, 5.5); if (voice) voice(N.o.voice ?? 1, s.length); return { n: N.o.n, s, d: N.tk }; }
}
