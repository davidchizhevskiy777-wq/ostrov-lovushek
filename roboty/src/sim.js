// Бой без картинки: физика, оружие, повреждения, соперник. Рисование читает отсюда положение и события.
import * as C from 'cannon-es';
import { HULLS, DRIVES, MODS, PLATES, ARENA, LEVELS, SLOTS, weight } from './data.js';
const V = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z), hyp = Math.hypot, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export const YAW = { front: 0, top: 0, back: PI, right: PI / 2, left: -PI / 2 };
const turnY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const FLOOR = 1, BOT = 2, WALL = 4, JUNK = 8;

export function layout(b) { // детали робота в координатах корпуса
  const h = HULLS[b.hull], d = DRIVES[b.drive], parts = [];
  const mod = (id, slot, key, pos) => { const m = MODS[key], a = YAW[id], c = turnY(m.c, a); parts.push({ id, slot, key, kind: 'mod', m, pos, yaw: a, c: [pos[0] + c[0], pos[1] + c[1], pos[2] + c[2]], r: m.r, w: m.w, max: m.hp, hp: m.hp, cd: 0, a: 0, ch: 1 }); };
  for (const [s] of SLOTS) if (b[s]) { if (s === 'sides') { mod('left', s, b[s], [-h.side[0], h.side[1], h.side[2]]); mod('right', s, b[s], h.side); } else mod(s, s, b[s], h[s]); }
  const unit = (id, x, z, pts, r) => parts.push({ id, kind: 'unit', key: b.drive, m: d, pos: [x, d.hub, z], yaw: 0, c: [x, d.hub, z], pts, r, w: d.w / d.units, max: d.hp, hp: d.hp });
  if (d.units === 2) for (const s of [-1, 1]) unit(s < 0 ? 'uL' : 'uR', s * h.ux, 0, [[s * h.ux, d.hub, h.uz], [s * h.ux, d.hub, -h.uz]], .4);
  else for (const s of [-1, 1]) for (const f of [1, -1]) unit('u' + (s < 0 ? 'L' : 'R') + (f > 0 ? 'f' : 'b'), s * h.ux, f * h.uz, [[s * h.ux, d.hub, f * h.uz]], .32);
  const M = weight(b), cm = [0, 0, 0]; const add = (p, w) => p.forEach((v, i) => cm[i] += v * w / M);
  add([0, -.16, 0], h.w + PLATES[b.plate].w); for (const p of parts) add([p.c[0], p.kind === 'unit' ? d.hub - .08 : p.c[1], p.c[2]], p.w);
  return { h, d, parts, cm, M };
}

const k0 = p => p.slot === 'front' ? 1 : 1.25;

export class Sim {
  constructor(a, b, o = {}) {
    this.t = 0; this.ev = []; this.shots = []; this.junk = []; this.over = null; this.o = o; this.wallsUp = true; this.rnd = o.rnd || Math.random;
    const w = this.w = new C.World({ gravity: V(0, -15, 0) }); w.solver.iterations = 10; w.defaultContactMaterial.friction = .22; w.defaultContactMaterial.restitution = .12; w.defaultContactMaterial.contactEquationStiffness = 2e7; w.defaultContactMaterial.contactEquationRelaxation = 4;
    const f = new C.Body({ mass: 0, shape: new C.Plane(), collisionFilterGroup: FLOOR, collisionFilterMask: BOT | JUNK }); f.quaternion.setFromEuler(-PI / 2, 0, 0); w.addBody(f);
    this.walls = []; for (let k = 0; k < 4; k++) for (let i = -1; i <= 1; i++) { const a = PI / 4 + k * PI / 2 + i * .33, q = new C.Body({ mass: 0, shape: new C.Box(V(1.66, 1.4, .3)), collisionFilterGroup: WALL, collisionFilterMask: BOT | JUNK }); q.position.set(Math.sin(a) * (ARENA.wall + .3), 1, Math.cos(a) * (ARENA.wall + .3)); q.quaternion.setFromEuler(0, a, 0); w.addBody(q); this.walls.push(q); }
    this.bots = [this.bot(a, 0), this.bot(b, 1)]; this.rams = [];
    const [p, e] = this.bots; p.foe = e; e.foe = p; const lv = LEVELS[o.level ?? 1]; p.out = o.fair ? 1 : lv[2]; e.out = o.fair ? 1 : lv[1]; e.ai = o.dummy ? null : { s: o.skill ?? .5, t: 0 }; if (o.skill0 !== undefined) p.ai = { s: o.skill0, t: 0 };
    p.body.addEventListener('collide', x => { if (x.body === e.body) this.rams.push([x.contact, Math.abs(x.contact.getImpactVelocityAlongNormal())]); });
  }
  bot(b, i) {
    const L = layout(b), body = new C.Body({ mass: L.M, angularDamping: .35, linearDamping: .02, collisionFilterGroup: BOT, collisionFilterMask: FLOOR | WALL | BOT | JUNK });
    const r = { i, b, ...L, body, max: L.h.hp, hp: L.h.hp, plate: PLATES[b.plate].k, in: { x: 0, z: 0, fire: {} }, stun: 0, burn: 0, down: 0, rise: 0, boost: 0, dealt: 0, hits: 0, torn: 0, ramT: 0, v: 0, grounded: 0, spin: 0 };
    r.o = V(...L.cm); body.addShape(new C.Box(V(...L.h.box)), V().vsub(r.o));
    for (const p of L.parts) { p.shape = new C.Sphere(p.kind === 'unit' ? .3 : p.r * .9); p.lc = V(...p.c).vsub(r.o); body.addShape(p.shape, p.lc.vadd(V(0, p.kind === 'unit' ? .06 : 0, 0))); if (p.pts) p.pts = p.pts.map(q => V(...q).vsub(r.o)); p.lp = V(...p.pos).vsub(r.o); }
    body.updateMassProperties(); const y = L.d.r - L.d.hub + L.cm[1]; body.position.set(0, y + .02, i ? -5.2 : 5.2); body.quaternion.setFromEuler(0, i ? 0 : PI, 0); this.w.addBody(body); return r;
  }
  // точка и направление из координат детали в мир
  at(r, p, [x, y, z]) { const q = turnY([x, y, z], p.yaw); return r.body.pointToWorldFrame(V(q[0], q[1], q[2]).vadd(p.lp)); }
  dir(r, p, v = [0, 0, 1]) { return r.body.vectorToWorldFrame(V(...turnY(v, p.yaw))); }
  part(r, id) { return r.parts.find(p => p.id === id); }
  fwd(r) { return r.body.vectorToWorldFrame(V(0, 0, 1)); }
  up(r) { return r.body.vectorToWorldFrame(V(0, 1, 0)); }
  emit(t, o) { this.ev.push({ t, ...o }); }
  // чего касается шар в точке p радиуса rad: ближайшая деталь соперника
  probe(f, p, rad) {
    let best = null, bd = 1e9; const l = f.body.pointToLocalFrame(p);
    for (const q of f.parts) if (q.hp > 0) { const d = l.distanceTo(q.lc) - q.r - rad; if (d < 0 && d - .12 < bd) { bd = d - .12; best = q; } }
    const b = f.h.box, x = l.x + f.o.x, y = l.y + f.o.y, z = l.z + f.o.z, d = hyp(x - clamp(x, -b[0], b[0]), y - clamp(y, -b[1], b[1]), z - clamp(z, -b[2], b[2])) - rad;
    if (d < 0 && d < bd) best = f; return best;
  }
  push(r, x, y, z, p) { const m = r.body.mass, rel = p ? p.vsub(r.body.position) : V(); r.body.applyImpulse(V(x * m, y * m, z * m), rel); }
  hurt(f, q, dmg, p, o = {}) { // q: деталь или сам робот
    if (this.over || f.hp <= 0) return; const by = f.foe; dmg *= .46 * (o.own ? 1 : by.out); if (!o.pierce) dmg *= f.plate; if (o.pierce === .5) dmg *= (1 + f.plate) / 2;
    if (!o.own) { by.dealt += dmg; if (!o.tick) by.hits++; }
    if (q === f) f.hp -= dmg; else { q.hp -= dmg; f.hp -= dmg * .3; if (q.hp <= 0) this.tear(f, q, p); }
    this.emit(o.tick ? 'tick' : 'hit', { p: p.clone(), dmg, f, q, k: o.k }); if (f.hp <= 0) this.end(by, 'ko', f);
  }
  tear(f, q, p) {
    q.hp = 0; f.foe.torn++; f.hp -= 5; const wp = f.body.pointToWorldFrame(q.lc); f.body.removeShape(q.shape);
    const j = new C.Body({ mass: q.w * .5, shape: new C.Box(V(q.r * .75, q.r * .55, q.r * .75)), angularDamping: .3, linearDamping: .15, collisionFilterGroup: JUNK, collisionFilterMask: FLOOR | WALL | BOT }); j.position.copy(wp); j.quaternion.copy(f.body.quaternion);
    const a = wp.vsub(f.body.position); a.normalize(); j.velocity.set(a.x * 4 + (this.rnd() - .5) * 3, 5 + this.rnd() * 3, a.z * 4 + (this.rnd() - .5) * 3); j.angularVelocity.set(this.rnd() * 14 - 7, this.rnd() * 14 - 7, this.rnd() * 14 - 7); j.allowSleep = true; this.w.addBody(j); this.junk.push(j);
    this.emit('off', { f, q, j, p: wp });
  }
  end(win, why, dead) { if (this.over || this.o.dummy) return; this.over = { win, why, t: this.t }; this.emit('end', { win, why, dead }); if (why === 'ko') { const f = dead; for (const q of f.parts) if (q.hp > 0) this.tear(f, q); f.dead = 1; this.push(f, 0, 4, 0); f.body.angularVelocity.set(4, 3, 5); this.emit('boom', { p: f.body.position.clone(), big: 1 }); } }

  step(dt) {
    this.t += dt; const { R } = ARENA; this.rams.length = 0;
    if (this.wallsUp && this.t > ARENA.open && !this.o.dummy) { this.wallsUp = false; for (const w of this.walls) this.w.removeBody(w); this.emit('walls', {}); }
    for (const r of this.bots) { if (r.ai) { if (this.over) r.in.x = r.in.z = 0; else this.think(r, dt); } this.drive(r, dt); }
    for (const r of this.bots) if (!r.dead) for (const p of r.parts) if (p.kind === 'mod' && p.hp > 0) this.weapon(r, p, dt);
    this.fly(dt); if (!this.over) this.hazards(dt);
    this.w.step(dt);
    for (const [ct, v] of this.rams) this.ram(ct, v);
    for (const r of this.bots) { const b = r.body, w = b.angularVelocity, l = w.length(); if (l > 9) w.scale(9 / l, w); const h = hyp(b.velocity.x, b.velocity.z); if (h > 15) { b.velocity.x *= 15 / h; b.velocity.z *= 15 / h; } if (b.velocity.y > 9) b.velocity.y = 9;
      if (!r.fell && hyp(b.position.x, b.position.z) > R + .1) { r.fell = 1; b.collisionFilterMask = JUNK | WALL; this.emit('fall', { f: r }); } if (r.fell && b.position.y < -2.5) { if (this.o.dummy) this.reset(r); else this.end(r.foe, 'out', r); } }
    for (const j of this.junk) if (hyp(j.position.x, j.position.z) > R) j.collisionFilterMask = 0;
    if (!this.over && !this.o.dummy && this.t >= ARENA.time) { const [a, b] = this.bots; this.end(a.hp / a.max >= b.hp / b.max ? a : b, 'time'); }
    if (this.o.dummy) { const e = this.bots[1]; if (e.hp < e.max * .15) { e.hp = e.max; this.emit('fix', { f: e }); } this.bots[0].hp = this.bots[0].max; }
  }
  reset(r) { r.fell = 0; const b = r.body; b.collisionFilterMask = FLOOR | WALL | BOT | JUNK; b.position.set(0, 2.5, r.i ? -4 : 4); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.quaternion.setFromEuler(0, r.i ? 0 : PI, 0); }

  drive(r, dt) {
    const b = r.body, d = r.d, m = b.mass, up = this.up(r); r.ramT -= dt; r.stun = Math.max(0, r.stun - dt); r.boost = Math.max(0, r.boost - dt); if (r.dead) return;
    if (r.burn > 0) { r.burn -= dt; r.bt = (r.bt || 0) + dt; if (r.bt > .3) { r.bt = 0; this.hurt(r, r, 1.1, b.position, { pierce: 1, tick: 1, k: 'burn' }); } }
    // перевернулся: сам встаёт, но платит прочностью
    if (up.y < .35 && b.position.y < 1.5 && !r.fell) r.down += dt; else if (!r.rise) r.down = 0;
    if (r.down > 2 && !r.rise) { r.rise = .75; this.hurt(r, r, 11, b.position, { own: 1, pierce: 1 }); this.emit('rise', { f: r }); }
    if (r.rise) { r.rise = Math.max(0, r.rise - dt); r.down = 0; const f = this.fwd(r), y = Math.atan2(f.x, f.z), q = new C.Quaternion().setFromEuler(0, y, 0); b.quaternion.slerp(q, 1 - Math.exp(-dt * 7), b.quaternion); b.angularVelocity.scale(.8, b.angularVelocity); if (b.position.y < 1.25) b.velocity.y = Math.max(b.velocity.y, 2.2); return; }
    let live = 0, tot = 0, bias = 0; r.grounded = 0;
    for (const p of r.parts) if (p.kind === 'unit') for (const q of p.pts) {
      tot++; if (p.hp <= 0) continue; const w = b.pointToWorldFrame(q); p.air = 1; if (up.y < .3 || hyp(w.x, w.z) > ARENA.R || r.fell) continue; const c = d.r - w.y; if (c < -.05 || c > .7) continue; p.air = 0;
      const n = r.parts.reduce((s, x) => s + (x.pts ? x.pts.length : 0), 0), vel = V(); b.getVelocityAtWorldPoint(w, vel); const F = m / n * clamp((c + .1) * 150 - vel.y * 13, 0, 75); b.applyForce(V(0, F, 0), w.vsub(b.position)); live++; bias += Math.sign(q.x);
    }
    r.grounded = live / tot; const f = this.fwd(r), fl = hyp(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl, vf = b.velocity.x * fx + b.velocity.z * fz, vl = b.velocity.x * fz - b.velocity.z * fx; r.v = vf;
    if (!live) return; const T = r.grounded, I = r.stun > 0 || this.over && this.over.win !== r ? { x: 0, z: 0 } : r.in, mag = Math.min(1, hyp(I.x, I.z)), yaw = Math.atan2(fx, fz);
    const slow = clamp(1.32 - r.M / 260, .85, 1.25); let want = 0, turn = 0; if (mag > .12) { const e = wrap(Math.atan2(I.x, I.z) - yaw); turn = clamp(e * 7, -1, 1) * d.turn * (r.h.turn || 1); want = d.v * slow * mag * clamp(Math.cos(e) * 1.25, -.1, 1); }
    r.spin = turn; if (T < 1) { turn += bias * -.55; want *= .35 + .65 * T; }
    const boost = r.boost > 0, ax = boost ? 44 * (this.o.fair ? 1 : 1) : clamp((want - vf) * 7, -d.a, d.a) * (d.push && want > 0 && Math.abs(vf) < 2 ? d.push : 1) * T, lat = clamp(-vl * 11, -d.grip, d.grip) * T;
    // сила у земли, а центр тяжести выше: высокие и тяжёлые сверху роботы кренятся
    b.applyForce(V((fx * ax + fz * lat) * m, 0, (fz * ax - fx * lat) * m), V(0, -(b.position.y) * .3, 0));
    b.angularVelocity.y += (turn - b.angularVelocity.y) * Math.min(1, dt * 14 * T);
    if (T > .4 && up.y > .5) { b.angularVelocity.x *= 1 - dt * 3; b.angularVelocity.z *= 1 - dt * 3; }
  }

  weapon(r, p, dt) {
    const f = r.foe, k = p.key, m = p.m, on = !!r.in.fire[p.slot] && r.stun <= 0 && !this.over, cd0 = p.cd; p.cd = Math.max(0, p.cd - dt); const go = on && cd0 <= 0, live = !f.dead && !f.fell;
    const up = this.up(r);
    if (m.hold) { p.on = on && p.ch > (p.on ? 0 : .25); p.ch = clamp(p.ch + (p.on ? -dt / 1.7 : dt / 2.8), 0, 1); }
    switch (k) {
      case 'saw': case 'drum': {
        p.a += dt * (r.stun > 0 ? 2 : k === 'saw' ? 26 : 20); p.tk = (p.tk || 0) - dt; if (r.stun > 0 || !live || this.over || p.tk > 0) break;
        for (const x of k === 'drum' ? [-.42, 0, .42] : [0]) { const w = this.at(r, p, [x, m.tip[1], m.tip[2]]), q = this.probe(f, w, k === 'saw' ? .42 : .34); if (!q) continue; const d = this.dir(r, p);
          if (k === 'saw') { p.tk = .12; this.hurt(f, q, k0(p) * 2.05, w, { tick: 1, k }); this.push(f, d.x * .22, .12, d.z * .22, w); } else { p.tk = 1; this.hurt(f, q, 8, w, { k }); this.push(f, d.x * 1.7, 2.3, d.z * 1.7, w); this.push(r, -d.x * 1.9, .2, -d.z * 1.9); } break; }
        break; }
      case 'hammer': { // p.a: 0 взведён, 1 внизу
        if (go) { p.cd = m.cd; p.sw = 1; this.emit('swing', { f: r, p: this.at(r, p, [0, .5, 0]) }); }
        if (p.sw) { p.a = Math.min(1, p.a + dt / .2); const an = -1.05 + p.a * 2.95, w = this.at(r, p, [0, .22 + Math.cos(an) * 1.38, Math.sin(an) * 1.38]), d = this.dir(r, p);
          const q = live && p.a > .4 && this.probe(f, w, .34); if (q) { p.sw = 0; this.hurt(f, q, 29, w, { k }); this.push(f, d.x * .8, -1.2, d.z * .8, w); this.emit('slam', { p: w }); } else if (p.a >= 1 || w.y < .12 && p.a > .2) { p.sw = 0; this.emit('slam', { p: w, miss: 1 }); if (up.y < .2) { this.push(r, 0, 5.5, 0); this.flipUp(r); } } }
        else p.a = Math.max(0, p.a - dt / .7); break; }
      case 'flipper': {
        if (go) { p.cd = m.cd; p.sw = .14; this.emit('flip', { p: this.at(r, p, [0, 0, .5]) }); if (up.y < .2) { this.push(r, 0, 5.5, 0); this.flipUp(r); } }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .09); const w = this.at(r, p, [0, .05, .62]), q = live && !p.done && this.probe(f, w, .5); if (q) { p.done = 1; const d = this.dir(r, p); this.hurt(f, q, 13, w, { k }); f.body.velocity.y = Math.max(0, f.body.velocity.y); this.push(f, d.x * 3.4, 6.6, d.z * 3.4); f.body.angularVelocity.vadd(V(d.z * 5.5, 0, -d.x * 5.5), f.body.angularVelocity); } }
        else { p.a = Math.max(0, p.a - dt / .5); p.done = 0; } break; }
      case 'spike': {
        if (go) { p.cd = m.cd; p.sw = .16; p.done = 0; this.emit('stab', { p: this.at(r, p, [0, 0, .6]) }); }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .08); for (const z of [.7, 1.15, 1.5]) { const w = this.at(r, p, [0, .02, z * (.4 + .6 * p.a)]), q = live && !p.done && this.probe(f, w, .2); if (q) { p.done = 1; const d = this.dir(r, p); this.hurt(f, q, 21, w, { k, pierce: .5 }); this.push(f, d.x * 2.2, .5, d.z * 2.2, w); } } }
        else p.a = Math.max(0, p.a - dt / .45); break; }
      case 'flame': {
        if (!p.on) break; const o = this.at(r, p, [0, .08, .55]), d = this.dir(r, p); this.emit('flame', { p: o, d }); p.tk = (p.tk || 0) - dt; if (p.tk > 0 || !live) break;
        for (const s of [.3, .9, 1.6, 2.3]) { const w = V(o.x + d.x * s, Math.max(.3, o.y + d.y * s - s * .16), o.z + d.z * s), q = this.probe(f, w, .28 + s * .16); if (q) { p.tk = .15; this.hurt(f, q, p.slot === 'front' ? 2.2 : 1.3, w, { tick: 1, pierce: 1, k }); f.burn = Math.max(f.burn, 1.8); break; } } break; }
      case 'magnet': {
        if (!p.on || !live) break; const o = this.at(r, p, [0, 0, .5]), d = this.dir(r, p), v = f.body.position.vsub(o), l = v.length(); if (l < 5.5 && (v.x * d.x + v.z * d.z) / l > .35) { const c = (l < 1.6 ? 9 : 24) / l; f.body.applyForce(V(-v.x * c * f.M, 0, -v.z * c * f.M)); p.tk = (p.tk || 0) - dt; if (l < 2.1 && p.tk <= 0) { p.tk = .2; f.stun = Math.max(f.stun, .22); this.hurt(f, this.probe(f, o, .5) || f, 1.6, o, { tick: 1, k: 'magnet' }); } this.emit('pull', { a: o, b: f.body.position.clone() }); } break; }
      case 'booster': { if (go) { p.cd = m.cd; r.boost = .3; p.a = .45; this.emit('boost', { p: this.at(r, p, [0, 0, .7]) }); } p.a = Math.max(0, p.a - dt); if (p.a > 0) this.emit('jet', { p: this.at(r, p, [0, 0, .75]), d: this.fwd(r).negate() }); break; }
      case 'tesla': {
        if (go) { const v = f.body.position.vsub(r.body.position); if (v.length() < 3.6 && live) { p.cd = m.cd; const l = f.parts.filter(q => q.hp > 0), q = this.rnd() < .5 || !l.length ? f : l[this.rnd() * l.length | 0], w = q === f ? f.body.position.clone() : f.body.pointToWorldFrame(q.lc); this.hurt(f, q, 13, w, { k, pierce: 1 }); f.stun = Math.max(f.stun, .95); p.a = .3; this.emit('zap', { a: this.at(r, p, [0, .72, 0]), b: w }); } else { p.cd = .5; this.emit('fizz', { p: this.at(r, p, [0, .72, 0]) }); } } p.a = Math.max(0, p.a - dt); break; }
      case 'rockets': { if (go) { p.cd = m.cd; p.q = 4; p.tk = 0; } if (p.q > 0 && (p.tk -= dt) <= 0) { p.tk = .13; p.q--; const s = p.q; const o = this.at(r, p, [(s % 2 ? .15 : -.15), .22 + (s > 1 ? .2 : 0), .45]), d = this.dir(r, p); this.shots.push({ k: 'rocket', r, p: o, v: V(d.x * 6 + (s % 2 ? d.z : -d.z) * 1.4, 2.6, d.z * 6 + (s % 2 ? -d.x : d.x) * 1.4), t: 2.6 }); this.emit('launch', { p: o }); } break; }
      case 'harpoon': { if (go) { p.cd = m.cd; const o = this.at(r, p, [0, .14, .6]), d = this.dir(r, p); p.a = 1; this.shots.push({ k: 'harpoon', r, w: p, p: o, v: V(d.x * 21, 0, d.z * 21), t: .42 }); this.emit('shoot', { p: o }); } break; }
    }
  }
  flipUp(r) { const u = this.up(r); if (u.y > .3) return; const f = this.fwd(r); r.body.angularVelocity.set(f.x * 6.4, 0, f.z * 6.4); }
  fly(dt) {
    for (const s of [...this.shots]) {
      const f = s.r.foe; s.t -= dt; const kill = () => { this.shots.splice(this.shots.indexOf(s), 1); s.dead = 1; if (s.w) s.w.a = 0; };
      if (s.hook) { const o = this.at(s.r, s.w, [0, .14, .6]); s.p = f.body.pointToWorldFrame(s.hook); s.a = o; const v = o.vsub(s.p), l = v.length(); if (s.t <= 0 || l < .7 || f.dead || s.r.dead || s.w.hp <= 0 || f.fell || s.r.fell) { kill(); continue; } const F = 25 / l; f.body.applyForce(V(v.x * F * f.M, 0, v.z * F * f.M)); s.r.body.applyForce(V(-v.x * F * .18 * s.r.M, 0, -v.z * F * .18 * s.r.M)); continue; }
      if (s.k === 'rocket') { const g = f.body.position.vsub(s.p); g.normalize(); const k = f.dead ? 0 : dt * 17; s.v.x += g.x * k; s.v.z += g.z * k; s.v.y += (g.y * 14 - 2.5) * dt; const l = s.v.length(); if (l > 9) s.v.scale(9 / l, s.v); }
      s.p = s.p.vadd(s.v.scale(dt)); if (s.k === 'harpoon') s.a = this.at(s.r, s.w, [0, .14, .6]); const q = !f.dead && !f.fell && this.probe(f, s.p, s.k === 'harpoon' ? .3 : .22);
      if (q) { if (s.k === 'harpoon') { this.hurt(f, q, 21, s.p, { k: 'harpoon' }); s.hook = f.body.pointToLocalFrame(s.p); s.t = .85; } else { this.hurt(f, q, 9.5, s.p, { k: 'rocket' }); this.push(f, s.v.x * .13, .9, s.v.z * .13, s.p); this.emit('boom', { p: s.p }); kill(); } }
      else if (s.t <= 0 || s.p.y < .05) { if (s.k === 'rocket') this.emit('boom', { p: s.p }); kill(); }
    }
  }
  ram(ct, v) {
    if (v < 3.2 || this.over) return; const [a, b] = this.bots, w = a.body.position.vadd(ct.bi === a.body ? ct.ri : ct.rj);
    for (const r of [a, b]) { if (r.ramT > 0) continue; const f = r.foe, d = f.body.position.vsub(r.body.position); d.normalize(); const to = r.body.velocity.dot(d), F = this.fwd(r), face = F.x * d.x + F.z * d.z; r.ramT = .45; if (to < 1.2 && r.boost <= 0) continue; let dmg = (v - 2.4) * 1.5 * clamp(r.M / 80, .7, 1.3); if (r.boost > 0) dmg *= 2;
      const front = this.part(r, 'front'); if (front && front.hp > 0 && front.key === 'wedge' && face > .6) { dmg *= 1.4; this.push(f, d.x * 1.8, 2.7, d.z * 1.8, w); } this.hurt(f, this.probe(f, w, .3) || f, Math.min(24, dmg), w, { k: 'ram' }); }
  }
  sawAt(i) { const [x, ph] = ARENA.saws[i]; return [x, Math.sin(this.t * .75 + ph) * 3.4]; }
  vent(i) { const c = (this.t + i * 3) % 6; return c < 3.6 ? 0 : c < 4.5 ? 1 : 2; } // 1 греется, 2 горит
  hazards(dt) {
    for (const r of this.bots) { r.hz = (r.hz || 0) - dt; if (r.hz > 0 || r.body.position.y > 1.5 || r.fell) continue; const b = r.body.position;
      for (let i = 0; i < 2; i++) { const [x, z] = this.sawAt(i); if (!r.d.step && hyp(b.x - x, b.z - z) < 1.9) { const w = V(x, .3, z), q = this.probe(r, w, .5); if (q) { r.hz = .3; this.hurt(r, q, 4.5, w, { own: 1, k: 'saw' }); this.push(r, (b.x - x) * .8, 1.6, (b.z - z) * .8, w); } }
        const [u, v] = ARENA.vents[i]; if (this.vent(i) === 2 && hyp(b.x - u, b.z - v) < 1.35) { r.hz = .2; this.hurt(r, r, 2.4, b.clone(), { own: 1, tick: 1, pierce: 1, k: 'flame' }); r.burn = Math.max(r.burn, .8); } } }
  }

  think(r, dt) {
    const A = r.ai, f = r.foe, b = r.body.position, e = f.body.position, s = A.s, I = r.in; A.t -= dt; A.m = (A.m || 0) - dt;
    const dx = e.x - b.x, dz = e.z - b.z, D = hyp(dx, dz) || 1, F = this.fwd(r), face = (F.x * dx + F.z * dz) / D / (hyp(F.x, F.z) || 1);
    const has = id => { const p = this.part(r, id); return p && p.hp > 0 && p; }, front = has('front'), armed = r.parts.some(p => p.kind === 'mod' && p.hp > 0 && !['shield', 'booster', 'wedge'].includes(p.key)), shy = ['rockets'].includes(r.b.top) && has('top') && !front;
    if (A.t <= 0) { A.t = .12 + (1 - s) * .38 * this.rnd() + .04; const n = (1 - s) * 1.6; A.ex = e.x + f.body.velocity.x * .25 * s + (this.rnd() - .5) * n; A.ez = e.z + f.body.velocity.z * .25 * s + (this.rnd() - .5) * n; }
    if (A.m <= 0) { const q = this.rnd(); A.mode = q < .16 + (1 - s) * .22 ? 'wide' : q < .3 + (1 - s) * .1 && D < 2.6 ? 'back' : 'go'; A.m = A.mode === 'go' ? 2 + this.rnd() * 2 : .5 + this.rnd() * .8; A.side = this.rnd() < .5 ? -1 : 1; }
    let x = A.ex - b.x, z = A.ez - b.z, l = hyp(x, z) || 1; x /= l; z /= l;
    if (A.mode === 'wide' && D > 1.8) { const c = 1.1 * A.side; [x, z] = [x + z * c, z - x * c]; } else if (A.mode === 'back' && D < 4 || shy && D < 4) { x = -x + z * .6 * A.side; z = -z - x * .6 * A.side; }
    // край, пилы и огонь
    const R0 = hyp(b.x, b.z), out = (x * b.x + z * b.z) / (R0 || 1), lim = ARENA.R - 2.9 + (D < 2 && face > .8 ? .5 : 0) - (r.b.drive === 'hover' ? .7 : 0); const vo = (r.body.velocity.x * b.x + r.body.velocity.z * b.z) / (R0 || 1); if (R0 + vo * .32 * (.4 + s * .6) > lim && out > -.3) { const k = clamp((R0 + vo * .32 - lim) * 1.3, .3, 3.4); x -= b.x / R0 * k; z -= b.z / R0 * k; }
    if (!r.d.step) for (let i = 0; i < 2; i++) { const [u, v] = this.sawAt(i), d = hyp(b.x - u, b.z - v); if (d < 2.3) { const k = (2.3 - d) * 1.1 * s; x += (b.x - u) / d * k; z += (b.z - v) / d * k; } }
    for (let i = 0; i < 2; i++) if (this.vent(i)) { const [u, v] = ARENA.vents[i], d = hyp(b.x - u, b.z - v) || 1; if (d < 2.6) { const k = (2.6 - d) * s; x += (b.x - u) / d * k; z += (b.z - v) / d * k; } }
    l = hyp(x, z) || 1; const gas = .72 + .28 * s; I.x = x / l * gas; I.z = z / l * gas;
    A.f = (A.f || 0) - dt; if (A.f > 0) return; A.f = .06 + (1 - s) * .32 * this.rnd(); const flipped = this.up(r).y < .2; I.fire = {};
    for (const p of r.parts) if (p.kind === 'mod' && p.hp > 0 && p.m.act) { const d = this.dir(r, p), c = (d.x * dx + d.z * dz) / D, k = p.key; let go = 0;
      if (k === 'hammer') go = flipped || D < 2.5 && D > .9 && c > .82; if (k === 'flipper') go = flipped || D < 2.25 && c > .8; if (k === 'spike') go = D < 2.7 && c > .88; if (k === 'flame') go = D < 3.2 && c > .82; if (k === 'magnet') go = D < 5 && c > .6; if (k === 'tesla') go = D < 3.3; if (k === 'rockets') go = D > 2 && c > .5; if (k === 'harpoon') go = D > 2.6 && D < 8 && c > .982; if (k === 'booster') go = face > .95 && D > 2 && D < 6 && R0 < 6.5 && hyp(e.x, e.z) < 8.4;
      if (go && (f.fell || f.rise)) go = 0; if (go) I.fire[p.slot] = 1; }
    if (!armed && has('back')?.key === 'booster' && face > .9 && R0 < 6) I.fire.back = 1;
  }
}
