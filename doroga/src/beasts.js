// Олени пасутся на лугу и уходят, если подойти близко; лиса сидит у опушки.
import * as T from 'three';
import { mat, clamp, lerp, rng } from './core.js';
import * as W from './world.js';
import { loadRig, actor, blend, tick } from './rig.js';
import deerB from '../assets/deer.glb'; import stagB from '../assets/stag.glb'; import foxB from '../assets/fox.glb';
const list = [];
export async function beasts(scene) {
  const fur = mat({ vcol: 1, rough: .95, spec: .01, wetK: .3, frag: 'a*=.72+.55*texture2D(uNz,vUv*.9).g;' }), D = { shade: (v, n, m) => .8 + .35 * clamp(n.y * .5 + .5), crease: .2 };
  const [d, s, f] = await Promise.all([loadRig(deerB, { ...D, colors: { Main: '#a5714a', Main_Light: '#cbb491', Main_Dark: '#6e4a30' } }), loadRig(stagB, { ...D, colors: { Material: '#7d5236', 'Material.003': '#b79f7d', 'Material.001': '#b29a74' } }), loadRig(foxB, { ...D, colors: { Main: '#c2622a', Main_Light: '#d9cfbd' } })]);
  const r = rng(9), add = (rig, x, z, h, yaw, o = {}) => { const a = actor(rig, fur); a.act.Idle.setEffectiveWeight(1); a.w.Idle = 1; a.mix.update(.01); a.g.updateMatrixWorld(true); a.mesh.computeBoundingBox(); const bb = a.mesh.boundingBox.clone().applyMatrix4(a.mesh.matrixWorld), k = h / (bb.max.y - Math.min(0, bb.min.y)); a.g.scale.setScalar(k); const p = a.g.position.set(x, 0, z); W.pushOut(p, .8); p.y = W.groundAt(p.x, p.z); scene.add(a.g); list.push({ a, p, yaw, home: p.clone(), t: r() * 5, m: 'eat', v: 0, ...o }); a.mix.update(r() * 4); };
  add(d, 26, -20, 1.32, .8); add(d, 29.5, -23.5, 1.25, 2.6); add(d, 23.5, -26, 1.05, 4.2); add(s, 31, -16.5, 2.05, 3.6); add(d, 24, -84, 1.3, 1.1); add(s, 29, -112, 2.1, -1.2); add(f, 9.4, -160.5, .58, -1.9, { fox: 1 }); add(d, -20, -170, 1.3, 1.5); return list;
}
export function roam(dt, hero, eye) {
  for (const e of list) {
    const p = e.p, dx = p.x - hero.x, dz = p.z - hero.z, d = Math.hypot(dx, dz), far = Math.hypot(p.x - eye.x, p.z - eye.z); e.a.g.visible = far < 130; if (far > 130) continue; e.t -= dt;
    if (e.fox) { blend(e.a, e.t > 0 ? { Idle: 1 } : { Idle_2: 1 }, dt, 3); if (e.t < -4) e.t = 6; tick(e.a, dt); continue; }
    if (d < 6.5 && e.m !== 'run') { e.m = 'run'; e.t = 3.2 + Math.random() * 2; e.aim = Math.atan2(dx, dz) + (Math.random() - .5) * .9; } else if (d < 13 && e.m === 'eat') { e.m = 'look'; e.t = 3; }
    if (e.t < 0) { const back = Math.hypot(p.x - e.home.x, p.z - e.home.z); if (e.m === 'run') { e.m = 'look'; e.t = 3; } else if (e.m === 'look') { e.m = 'eat'; e.t = 6 + Math.random() * 8; } else if (e.m === 'walk') { e.m = 'eat'; e.t = 5 + Math.random() * 9; } else { e.m = 'walk'; e.t = 2 + Math.random() * 3; e.aim = back > 7 && Math.hypot(e.home.x - hero.x, e.home.z - hero.z) > 14 ? Math.atan2(e.home.x - p.x, e.home.z - p.z) : e.yaw + (Math.random() - .5) * 2.4; } }
    const v = e.m === 'run' ? 6.4 : e.m === 'walk' ? .95 : 0; e.v = lerp(e.v, v, Math.min(1, dt * 4)); if (e.v > .05) { let q = Math.atan2(Math.sin(e.aim - e.yaw), Math.cos(e.aim - e.yaw)); e.yaw += clamp(q, -1, 1) * dt * 3.4; const nx = p.x + Math.sin(e.yaw) * e.v * dt, nz = p.z + Math.cos(e.yaw) * e.v * dt, bad = W.dRiver(nx, nz) < 8.5 || Math.abs(nx) > 90 || nz > 28 || (e.home.z > -140 ? nz < -140 : nz > -150); if (bad) e.aim += dt * 5; else { p.x = nx; p.z = nz; W.pushOut(p, .55); } }
    p.y = lerp(p.y, W.groundAt(p.x, p.z), Math.min(1, dt * 12)); const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); e.a.g.rotation.set(-Math.atan2(W.hAt(p.x + fx * .6, p.z + fz * .6) - W.hAt(p.x - fx * .6, p.z - fz * .6), 1.2) * .8, e.yaw, 0, 'YXZ'); const g = clamp((e.v - 1.6) / 2), w = clamp(e.v / .8) * (1 - g), s = 1 - Math.max(g, w); blend(e.a, { [e.a.act.Gallop ? 'Gallop' : 'Walk']: e.a.act.Gallop ? g : g + w, Walk: e.a.act.Gallop ? w : g + w, Eating: e.m === 'eat' ? s : 0, Idle: e.m !== 'eat' ? s : 0 }, dt, 5); if (!e.a.act.Gallop) e.a.act.Walk.setEffectiveTimeScale(1 + g * 1.6); tick(e.a, dt);
  }
}
