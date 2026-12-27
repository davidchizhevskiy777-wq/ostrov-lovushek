// Бой без картинки: физика, оружие, повреждения, соперник. Рисование читает отсюда положение и события.
import * as C from 'cannon-es';
import { HULLS, DRIVES, MODS, PLATES, ARENAS, LEVELS, SLOTS, TIME, OPEN, weight, upOf } from './data.js';
const V = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z), hyp = Math.hypot, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export const YAW = { front: 0, top: 0, top2: 0, back: PI, right: PI / 2, left: -PI / 2 };
const turnY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const FLOOR = 1, BOT = 2, WALL = 4, JUNK = 8;

const NODRIVE = { n: 'Без хода', w: 0, hp: 1, r: .4, hub: -.2, v: 0, a: 0, turn: 0, grip: 0, units: 0 };
const HEAVY = { hammer: 1, czar: 1, fist: 1, spike: 1, drum: 1, cannon: 1 }, SHOT = { cannon: 1, rocket: 1, fireball: 1, laser: 1 };
export function layout(b) { // детали робота в координатах корпуса
  const Z = b.size || 1, h0 = HULLS[b.hull], d0 = DRIVES[b.drive] || NODRIVE, up3 = a => a.map(v => v * Z), h = Z === 1 ? h0 : { ...h0, box: up3(h0.box), ux: h0.ux * Z, uz: h0.uz * Z, ...Object.fromEntries(['front', 'top', 'top2', 'side', 'back'].map(k => [k, up3(h0[k])])) }, d = Z === 1 ? d0 : { ...d0, r: d0.r * Z, hub: d0.hub * Z }, parts = [];
  const mod = (id, key, pos) => { const u = upOf(b, id), z = Z * (u.z || 1), m = { ...MODS[key], w: MODS[key].w + (u.w || 0) }; m.hp *= u.hp || 1; if (m.cd) m.cd *= u.cd || 1; const k = b.rot?.[id] || 0, a = YAW[id] + k * PI / 4, side = id === 'left' ? -1 : id === 'right' ? 1 : 0; pos = [...pos]; if (id !== 'front' && id !== 'back') pos[2] += (b.sh?.[id] || 0) * .17 * Z; if (side && k) { const q = Math.min(1, Math.abs(Math.sin(k * PI / 4)) + (k === 4 ? 1 : 0)); pos[0] += side * .2 * q * Z; pos[1] += .1 * q * Z; } const c = turnY(m.c.map(v => v * z), a); parts.push({ id, u, z, slot: id, key, kind: 'mod', m, pos, yaw: a, c: [pos[0] + c[0], pos[1] + c[1], pos[2] + c[2]], r: m.r * z, w: m.w, max: m.hp, hp: m.hp, cd: 0, a: 0, ch: 1 }); };
  for (const [s] of SLOTS) if (b[s]) mod(s, b[s], s === 'left' ? [-h.side[0], h.side[1], h.side[2]] : s === 'right' ? h.side : h[s]);
  const unit = (id, x, z, pts, r) => parts.push({ id, kind: 'unit', key: b.drive, m: d, pos: [x, d.hub, z], yaw: 0, c: [x, d.hub, z], pts, r, w: d.w / d.units, max: d.hp, hp: d.hp });
  if (d.units === 2) for (const s of [-1, 1]) unit(s < 0 ? 'uL' : 'uR', s * h.ux, 0, [[s * h.ux, d.hub, h.uz], [s * h.ux, d.hub, -h.uz]], .4 * Z);
  else if (d.units) for (const s of [-1, 1]) for (const f of [1, -1]) unit('u' + (s < 0 ? 'L' : 'R') + (f > 0 ? 'f' : 'b'), s * h.ux, f * h.uz, [[s * h.ux, d.hub, f * h.uz]], (d.flip ? .42 : .32) * Z);
  const hw = Math.max(h.w, 14), M = weight(b) + hw - h.w, cm = [0, 0, 0]; const add = (p, w) => p.forEach((v, i) => cm[i] += v * w / M);
  add([0, -.16 * Z, 0], hw + PLATES[b.plate].w); for (const p of parts) add([p.c[0], p.kind === 'unit' ? d.hub - .08 * Z : p.c[1], p.c[2]], p.w);
  return { h, d, parts, cm, M: M * Z, Z };
}


export const speed = M => clamp(1.34 - M / 290, .82, 1.25);
export class Sim {
  constructor(a, foes, o = {}) {
    if (!Array.isArray(foes)) foes = [{ b: foes, s: o.skill ?? .5 }];
    const R = this.A = ARENAS[o.arena || 'shop']; this.t = 0; this.ev = []; this.shots = []; this.mines = []; this.junk = []; this.over = null; this.o = o; this.wallsUp = R.walls.length > 0; this.rnd = o.rnd || Math.random;
    const w = this.w = new C.World({ gravity: V(0, -(R.gravity || 15), 0) }); w.solver.iterations = 10; w.defaultContactMaterial.friction = R.grip ? .08 : .22; w.defaultContactMaterial.restitution = .12; w.defaultContactMaterial.contactEquationStiffness = 2e7; w.defaultContactMaterial.contactEquationRelaxation = 4;
    const f = new C.Body({ mass: 0, shape: new C.Plane(), collisionFilterGroup: FLOOR, collisionFilterMask: BOT | JUNK }); f.quaternion.setFromEuler(-PI / 2, 0, 0); w.addBody(f);
    this.walls = []; for (const k of R.walls) for (let i = -1; i <= 1; i++) { const a = k * PI / 180 + i * .33 * (R.walls.length > 4 ? .75 : 1), l = R.R - .15, q = new C.Body({ mass: 0, shape: new C.Box(V(R.walls.length > 4 ? 1.3 : 1.66, 1.4, .3)), collisionFilterGroup: WALL, collisionFilterMask: BOT | JUNK }); q.position.set(Math.sin(a) * l, 1, Math.cos(a) * l); q.quaternion.setFromEuler(0, a, 0); w.addBody(q); this.walls.push(q); }
    for (const [x, z] of R.bumpers || []) { const q = new C.Body({ mass: 0, shape: new C.Sphere(.62), collisionFilterGroup: WALL, collisionFilterMask: BOT | JUNK }); q.position.set(x, .4, z); w.addBody(q); }
    const n = foes.length; this.bots = [this.bot(a, 0, 0, 5.2, 1), ...foes.map((q, i) => this.bot(q.b, i + 1, (i - (n - 1) / 2) * 2.9, (q.b.size ? -5.6 : -5.2) + (n > 2 && i === 1 ? 1.2 : 0), q.k || 1))]; this.rams = [];
    if (o.keep) { const p = this.bots[0], K = o.keep; p.hp = p.max * K.hp; p.out2 = K.out || 1; p.plate *= K.arm || 1; p.vk = K.v || 1; p.ck = K.cd || 1; for (const q of p.parts) { const f = K.parts?.[q.id]; if (f !== undefined) { q.hp = q.max * f; if (f <= 0) { q.hp = 0; p.body.removeShape(q.shape); } } } }
    const lv = LEVELS[o.level ?? 1], sk = [.72, .95, 1.1][o.level ?? 1], p = this.bots[0]; p.out = (o.fair ? 1 : lv[2]) * (p.out2 || 1); if (o.skill0 !== undefined) p.ai = { s: o.skill0, t: 0 };
    this.bots.slice(1).forEach((e, i) => { e.foe = p; e.out = (o.fair ? 1 : lv[1]) * (foes[i].dm || 1); e.ai = o.dummy ? null : { s: Math.min(1, (foes[i].s ?? .5) * (o.fair ? 1 : sk)), t: 0 }; }); p.foe = this.bots[1];
    p.body.addEventListener('collide', x => { const e = this.bots.find(q => q.body === x.body); if (e && e.i) this.rams.push([x.contact, Math.abs(x.contact.getImpactVelocityAlongNormal()), e]); });
  }
  bot(b, i, x0, z0, k) {
    const L = layout(b), body = new C.Body({ mass: L.M, angularDamping: .35, linearDamping: .02, collisionFilterGroup: BOT, collisionFilterMask: FLOOR | WALL | BOT | JUNK });
    const r = { i, b, ...L, body, team: i ? 1 : 0, max: L.h.hp * k, hp: L.h.hp * k, chill: 0, wet: 0, web: 0, mag: -9, fly: -9, bst: -9, vk: 1, ck: 1, res: L.Z > 1 ? .3 : 1, shield: 0, heal: 0, held: 0, plate: PLATES[b.plate].k, in: { x: 0, z: 0, fire: {} }, stun: 0, burn: 0, down: 0, rise: 0, boost: 0, dealt: 0, hits: 0, torn: 0, ramT: 0, v: 0, grounded: 0, spin: 0 };
    r.o = V(...L.cm); body.addShape(new C.Box(V(...L.h.box)), V().vsub(r.o));
    for (const p of L.parts) { p.shape = new C.Sphere(p.kind === 'unit' ? (L.d.flip ? .42 : .3) * L.Z : p.r * .9); p.lc = V(...p.c).vsub(r.o); body.addShape(p.shape, p.lc.vadd(V(0, p.kind === 'unit' ? .06 * L.Z : 0, 0))); if (p.pts) p.pts = p.pts.map(q => V(...q).vsub(r.o)); p.lp = V(...p.pos).vsub(r.o); }
    body.updateMassProperties(); const y = L.d.r - L.d.hub + L.cm[1]; body.position.set(x0, y + .02, z0); r.home = [x0, z0]; body.quaternion.setFromEuler(0, i ? 0 : PI, 0); this.w.addBody(body); return r;
  }
  // точка и направление из координат детали в мир
  at(r, p, [x, y, z]) { const k = p.z || 1, q = turnY([x * k, y * k, z * k], p.yaw); return r.body.pointToWorldFrame(V(q[0], q[1], q[2]).vadd(p.lp)); }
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
  push(r, x, y, z, p) { const m = r.body.mass * r.res * (this.cu && r !== this.cr ? this.cu.pw || 1 : 1), rel = p ? p.vsub(r.body.position) : V(); r.body.applyImpulse(V(x * m, y * m, z * m), rel); }
  // сочетания: что было с соперником до удара
  combo(by, f, k, p) {
    const T = this.t, hit = (id, m) => { const C = by.cmb ||= {}; if (!(T - C[id] < 1.1)) { C[id] = T; this.emit('combo', { id, by, f, p: p.clone() }); } return m; };
    if (f.chill > 0 && HEAVY[k]) { f.chill = 0; return hit('crack', 1.8); } if (k === 'mine' && f.burn > 0) return hit('bang', 1.8); if (k === 'tesla' && f.wet > 0) { f.wet = 0; f.stun = Math.max(f.stun, 1.9); return hit('shock', 1.6); }
    if ((k === 'saw' || k === 'drill') && by.parts.some(q => q.lock?.f === f)) return hit('vise', 1.5); if (k === 'spike' && T - by.bst < 1) return hit('lance', 1.6); if (SHOT[k] && k !== 'laser' && T - f.mag < 1.6) return hit('aim', 1.5);
    if (SHOT[k] && T - f.fly < 1.6 && f.body.position.y > 1.25 * f.Z) return hit('sky', 1.6); if (!f.crack && (k === 'flame' || k === 'fireball' ? f.chill > 0 : k === 'freezer' && f.burn > 0)) { f.crack = 1; f.plate = Math.max(1, f.plate * 1.15); f.burn = f.chill = 0; return hit('heat', 1); } return 1;
  }
  hurt(f, q, dmg, p, o = {}) { // q: деталь или сам робот
    if (this.over || f.gone || f.hp <= 0) return; const by = o.by || f.foe, u = !o.own && this.cu; if (u) dmg *= u.k || 1; if (!o.own && o.k && o.k !== 'burn') dmg *= this.combo(by, f, o.k, p); dmg *= .33 * (o.own ? 1 : by.out); if (!o.pierce) dmg *= f.plate; if (o.pierce === .5) dmg *= (1 + f.plate) / 2; if (f.shield > 0) { dmg *= .15; this.emit('block', { p: p.clone(), f }); }
    if (u) { if (u.burn) f.burn = Math.max(f.burn, u.burn); if (u.chill) f.chill = Math.max(f.chill, u.chill); if (u.stun) f.stun = Math.max(f.stun, u.stun); }
    if (!o.own) { by.dealt += dmg; if (!o.tick) by.hits++; }
    if (q === f) f.hp -= dmg * (o.body || 1); else { q.hp -= dmg * (o.cut || 1); f.hp -= dmg * (o.thru || .3); if (q.hp <= 0) this.tear(f, q, p); }
    this.emit(o.tick ? 'tick' : 'hit', { p: p.clone(), dmg, f, q, k: o.k }); if (f.Z > 1 && !f.rage && f.hp < f.max * .5 && f.hp > 0) { f.rage = 1; f.ck *= 1.35; f.vk *= 1.15; this.emit('rage', { f }); } if (f.hp <= 0) this.end(by, 'ko', f);
  }
  tear(f, q, p) {
    q.hp = 0; f.foe.torn++; f.hp -= 5; const wp = f.body.pointToWorldFrame(q.lc); f.body.removeShape(q.shape);
    const j = new C.Body({ mass: q.w * .5, shape: new C.Box(V(q.r * .75, q.r * .55, q.r * .75)), angularDamping: .3, linearDamping: .15, collisionFilterGroup: JUNK, collisionFilterMask: FLOOR | WALL | BOT }); j.position.copy(wp); j.quaternion.copy(f.body.quaternion);
    const a = wp.vsub(f.body.position); a.normalize(); j.velocity.set(a.x * 4 + (this.rnd() - .5) * 3, 5 + this.rnd() * 3, a.z * 4 + (this.rnd() - .5) * 3); j.angularVelocity.set(this.rnd() * 14 - 7, this.rnd() * 14 - 7, this.rnd() * 14 - 7); j.allowSleep = true; this.w.addBody(j); this.junk.push(j);
    this.emit('off', { f, q, j, p: wp });
  }
  live(team) { return this.bots.filter(r => r.team === team && !r.gone); }
  end(win, why, dead) {
    if (this.over || this.o.dummy) return; const last = !dead || this.live(dead.team).filter(r => r !== dead).length === 0; if (dead) dead.gone = 1;
    if (last) { win = this.bots[0].team === win.team ? this.bots[0] : this.live(win.team)[0] || win; this.over = { win, why, t: this.t }; }
    if (why === 'ko') { const f = dead; for (const q of f.parts) if (q.hp > 0) this.tear(f, q); f.dead = 1; this.push(f, 0, 4, 0); f.body.angularVelocity.set(4, 3, 5); this.emit('boom', { p: f.body.position.clone(), big: 1 }); }
    this.emit(last ? 'end' : 'down', { win, why, dead });
  }
  void(x, z) { const l = hyp(x, z); return l > this.A.R || this.A.hole && l < this.A.hole; }

  step(dt) {
    this.t += dt; const { R } = this.A, dm = this.o.dummy; this.rams.length = 0;
    if (this.wallsUp && this.t > OPEN && !dm && !this.A.keep) { this.wallsUp = false; for (const w of this.walls) this.w.removeBody(w); this.emit('walls', {}); }
    for (const r of this.bots) if (!r.gone) { let bd = 1e9; for (const e of this.bots) if (e.team !== r.team && !e.gone) { const d = e.body.position.distanceTo(r.body.position) + (e.fell ? 50 : 0) - (e === r.foe ? .6 : 0); if (d < bd) { bd = d; r.foe = e; } } }
    for (const r of this.bots) { if (r.ai) { if (this.over || r.gone) r.in.x = r.in.z = 0; else this.think(r, dt); } this.drive(r, dt); }
    for (const r of this.bots) if (!r.gone) for (const p of r.parts) if (p.kind === 'mod' && p.hp > 0) { this.cu = p.u; this.cr = r; this.weapon(r, p, dt * (r.chill > 0 ? .55 : 1) * r.ck); this.cu = null; }
    this.fly(dt); this.mine(dt); if (!this.over) this.hazards(dt);
    this.w.step(dt);
    for (const [ct, v, e] of this.rams) this.ram(ct, v, e);
    for (const r of this.bots) { const b = r.body, w = b.angularVelocity, l = w.length(); if (l > 9) w.scale(9 / l, w); const h = hyp(b.velocity.x, b.velocity.z); if (h > 15) { b.velocity.x *= 15 / h; b.velocity.z *= 15 / h; } if (b.velocity.y > 9) b.velocity.y = 9;
      if (!r.fell && b.position.y < 1.6 * r.Z && this.void(b.position.x, b.position.z)) { r.fell = 1; b.collisionFilterMask = JUNK | WALL; if (!r.gone) this.emit('fall', { f: r }); } if (r.fell && b.position.y < -2.5) { if (dm) this.reset(r); else if (!r.gone) this.end(r.foe, 'out', r); if (b.position.y < -14) { b.velocity.set(0, 0, 0); b.position.y = -14; } } }
    for (const j of this.junk) if (this.void(j.position.x, j.position.z)) j.collisionFilterMask = 0; else if (j.position.y < -20) j.velocity.set(0, 0, 0);
    if (!this.over && !dm && this.t >= TIME) { const q = t => { const l = this.bots.filter(r => r.team === t); return l.reduce((s, r) => s + (r.gone ? 0 : r.hp), 0) / l.reduce((s, r) => s + r.max, 0); }; this.end(q(0) >= q(1) ? this.bots[0] : this.live(1)[0], 'time'); }
    if (dm) { const e = this.bots[1]; if (e.hp < e.max * .15) { e.hp = e.max; this.emit('fix', { f: e }); } this.bots[0].hp = this.bots[0].max; }
  }
  reset(r) { r.fell = 0; const b = r.body; b.collisionFilterMask = FLOOR | WALL | BOT | JUNK; b.position.set(r.home[0], 2.5, r.home[1]); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.quaternion.setFromEuler(0, r.i ? 0 : PI, 0); }

  drive(r, dt) {
    const b = r.body, d = r.d, m = b.mass, up = this.up(r); r.ramT -= dt; r.stun = Math.max(0, r.stun - dt * (r.Z > 1 ? 2 : 1)); r.wet = Math.max(0, r.wet - dt); r.web = Math.max(0, r.web - dt); r.boost = Math.max(0, r.boost - dt); r.chill = Math.max(0, r.chill - dt); r.shield = Math.max(0, r.shield - dt); r.held = Math.max(0, r.held - dt); if (r.gone) return;
    if (r.heal > 0) { r.heal -= dt; const k = dt / 2.5; r.hp = Math.min(r.max, r.hp + r.max * .15 * k); for (const p of r.parts) if (p.hp > 0) p.hp = Math.min(p.max, p.hp + p.max * .5 * k); this.emit('mend', { f: r }); }
    if (r.burn > 0) { r.burn -= dt; r.bt = (r.bt || 0) + dt; if (r.bt > .3) { r.bt = 0; this.hurt(r, r, 1.1, b.position, { pierce: 1, tick: 1, k: 'burn' }); } }
    // перевернулся: сам встаёт, но платит прочностью
    const inv = d.flip && up.y < -.3; if (up.y < .35 && !(inv && r.grounded > .4) && b.position.y < 1.5 * r.Z && !r.fell) r.down += dt; else if (!r.rise) r.down = 0;
    if (r.down > 2 && !r.rise) { r.rise = .75; this.hurt(r, r, 11, b.position, { own: 1, pierce: 1 }); this.emit('rise', { f: r }); }
    if (r.rise) { r.rise = Math.max(0, r.rise - dt); r.down = 0; const f = this.fwd(r), y = Math.atan2(f.x, f.z), q = new C.Quaternion().setFromEuler(0, y, 0); b.quaternion.slerp(q, 1 - Math.exp(-dt * 7), b.quaternion); b.angularVelocity.scale(.8, b.angularVelocity); if (b.position.y < 1.25 * r.Z) b.velocity.y = Math.max(b.velocity.y, 2.2); return; }
    let live = 0, tot = 0, bias = 0; r.grounded = 0;
    for (const p of r.parts) if (p.kind === 'unit') for (const q of p.pts) {
      tot++; if (p.hp <= 0) continue; const w = b.pointToWorldFrame(q); p.air = 1; if ((up.y < .3 && !inv) || this.void(w.x, w.z) || r.fell) continue; const c = d.r - w.y; if (c < -.05 || c > .7 * r.Z) continue; p.air = 0;
      const n = r.parts.reduce((s, x) => s + (x.pts ? x.pts.length : 0), 0), vel = V(); b.getVelocityAtWorldPoint(w, vel); const F = m / n * clamp((c + .1) * 150 - vel.y * 13, 0, 75); b.applyForce(V(0, F, 0), w.vsub(b.position)); live++; bias += Math.sign(q.x);
    }
    r.grounded = tot ? live / tot : 0; const f = this.fwd(r), fl = hyp(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl, vf = b.velocity.x * fx + b.velocity.z * fz, vl = b.velocity.x * fz - b.velocity.z * fx; r.v = vf;
    if (!live) return; const T = r.grounded, I = r.stun > 0 || this.over && this.over.win.team !== r.team ? { x: 0, z: 0 } : r.in, mag = Math.min(1, hyp(I.x, I.z)), yaw = Math.atan2(fx, fz);
    const slow = speed(r.M) * (r.h.v || 1) * (r.chill > 0 ? .42 : 1) * (r.held > 0 && r.Z === 1 ? .45 : 1) * (r.web > 0 ? .18 : 1) * r.vk, ice = this.A.grip && !d.ice ? this.A.grip : 1, g = this.w.gravity.y < -10 ? 1 : .7; let want = 0, turn = 0; if (mag > .12) { const e = wrap(Math.atan2(I.x, I.z) - yaw); turn = clamp(e * 7, -1, 1) * d.turn * (r.h.turn || 1); want = d.v * slow * mag * clamp(Math.cos(e) * 1.25, -.1, 1); }
    r.spin = turn; if (T < 1) { turn += bias * -.55; want *= .35 + .65 * T; }
    const boost = r.boost > 0, ax = boost ? 44 : clamp((want - vf) * 7, -d.a * (ice < 1 ? .5 : 1) * g, d.a * (ice < 1 ? .5 : 1) * g) * (d.push && want > 0 && Math.abs(vf) < 2 ? d.push : 1) * T, lat = clamp(-vl * 11, -d.grip * ice * g, d.grip * ice * g) * T;
    // сила у земли, а центр тяжести выше: высокие и тяжёлые сверху роботы кренятся
    b.applyForce(V((fx * ax + fz * lat) * m, 0, (fz * ax - fx * lat) * m), V(0, -(b.position.y) * .3, 0));
    b.angularVelocity.y += (turn - b.angularVelocity.y) * Math.min(1, dt * 14 * T);
    if (T > .4 && Math.abs(up.y) > .5) { b.angularVelocity.x *= 1 - dt * 3; b.angularVelocity.z *= 1 - dt * 3; }
  }

  weapon(r, p, dt) {
    const f = r.foe, k = p.key, m = p.m, on = !!r.in.fire[p.id] && r.stun <= 0 && !this.over, cd0 = p.cd; p.cd = Math.max(0, p.cd - dt); const go = on && cd0 <= 0, live = !f.gone && !f.fell;
    const up = this.up(r);
    if (m.hold) { p.on = on && p.ch > (p.on ? 0 : .25); p.ch = clamp(p.ch + (p.on ? -dt / 1.7 / (p.u.ch || 1) : dt / 2.8), 0, 1); }
    const wave = w => { if (k !== 'czar') return; this.emit('wave', { p: w }); const v = f.body.position.vsub(w), l = hyp(v.x, v.z) || 1; if (live && l < 3 * p.z) { this.hurt(f, f, 9, f.body.position, { k: 'wave' }); this.push(f, v.x / l * 3.6, 2.6, v.z / l * 3.6); } };
    switch (k) {
      case 'saw': case 'drill': { // p.bite: чем дольше контакт, тем сильнее режет; соперника держит, а не отталкивает
        p.a += dt * (r.stun > 0 ? 2 : 26); p.tk = (p.tk || 0) - dt; p.bite = Math.max(0, (p.bite || 0) - dt * .9); if (r.stun > 0 || !live || this.over) break; const d = this.dir(r, p), w = this.at(r, p, [0, .0, k === 'saw' ? .72 : .84]), q = this.probe(f, w, p.z * .46); if (!q) break;
        p.bite = Math.min(1, p.bite + dt * 1.9); const a = r.body.velocity, b = f.body.velocity, g = Math.min(1, dt * 7) * f.res; if (!f.fell) { b.x += (a.x - b.x) * g; b.z += (a.z - b.z) * g; } f.held = Math.max(f.held, .1);
        if (p.tk <= 0) { p.tk = .12; const n = 1 + p.bite * .9; this.hurt(f, q, (k === 'saw' ? 2.2 : 1.8) * n, w, k === 'saw' ? { tick: 1, k, cut: 1.6, thru: .42 } : { tick: 1, k, pierce: .5, thru: .75 }); } break; }
      case 'drum': {
        p.a += dt * (r.stun > 0 ? 2 : 20); p.tk = (p.tk || 0) - dt; if (r.stun > 0 || !live || this.over || p.tk > 0) break;
        for (const x of [-.42, 0, .42]) { const w = this.at(r, p, [x, 0, .5]), q = this.probe(f, w, p.z * .34); if (!q) continue; const d = this.dir(r, p); p.tk = 1.05 * (p.u.cd || 1); this.hurt(f, q, 7.4, w, { k }); this.push(f, d.x * 1.4, 2.1, d.z * 1.4, w); this.push(r, -d.x * 1.9, .2, -d.z * 1.9); break; }
        break; }
      case 'spinner': {
        p.a += dt * (r.stun > 0 ? 1.5 : 7.5); p.tk = (p.tk || 0) - dt; if (r.stun > 0 || !live || this.over || p.tk > 0) break;
        for (let i = 0; i < 3; i++) { const a = p.a + i * PI * 2 / 3, w = this.at(r, p, [Math.sin(a) * 1.5, -.3, Math.cos(a) * 1.5]), q = this.probe(f, w, p.z * .34); if (!q) continue; p.tk = .62; const v = f.body.position.vsub(r.body.position); v.normalize(); this.hurt(f, q, 7.8, w, { k }); this.push(f, v.x * 1.2, 1, v.z * 1.8, w); break; } break; }
      case 'hammer': case 'czar': { // p.a: 0 взведён, 1 внизу
        if (go) { p.cd = m.cd; p.sw = 1; this.emit('swing', { f: r, p: this.at(r, p, [0, .5, 0]) }); }
        if (p.sw) { p.a = Math.min(1, p.a + dt / .2); const an = -.7 + p.a * 2.6, w = this.at(r, p, [0, .22 + Math.cos(an) * 1.38, Math.sin(an) * 1.38]), d = this.dir(r, p);
          const q = live && p.a > .4 && this.probe(f, w, p.z * .34); if (q) { p.sw = 0; this.hurt(f, q, 34, w, { k }); this.push(f, d.x * .8, -1.2, d.z * .8, w); this.emit('slam', { p: w }); wave(w); } else if (p.a >= 1 || w.y < .12 && p.a > .2) { p.sw = 0; this.emit('slam', { p: w, miss: 1 }); wave(w); if (up.y < .2) { this.push(r, 0, 5.5, 0); this.flipUp(r); } } }
        else p.a = Math.max(0, p.a - dt / .7); break; }
      case 'flipper': {
        if (go) { p.cd = m.cd; p.sw = .14; this.emit('flip', { p: this.at(r, p, [0, 0, .5]) }); if (up.y < .2) { this.push(r, 0, 5.5, 0); this.flipUp(r); } }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .09); const w = this.at(r, p, [0, .05, .62]), q = live && !p.done && this.probe(f, w, p.z * .5); if (q) { p.done = 1; const d = this.dir(r, p); this.hurt(f, q, 13, w, { k }); f.body.velocity.y = Math.max(0, f.body.velocity.y); f.fly = this.t; this.push(f, d.x * 2.9, 6.4, d.z * 2.9); f.body.angularVelocity.vadd(V(d.z * 5.5, 0, -d.x * 5.5), f.body.angularVelocity); } }
        else { p.a = Math.max(0, p.a - dt / .5); p.done = 0; } break; }
      case 'spike': { // выпад: робот сам подаётся вперёд, копьё входит и держит соперника
        const d = this.dir(r, p); if (go) { p.cd = m.cd; p.sw = .26; p.done = 0; this.emit('stab', { p: this.at(r, p, [0, 0, .6]) }); if (r.grounded > .3) this.push(r, d.x * 3.4, 0, d.z * 3.4); }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .09); if (live && !p.done) for (const z of [.55, .95, 1.35, 1.7]) { if (z > .7 + p.a * 1.1) break; const w = this.at(r, p, [0, .02, z]), q = this.probe(f, w, p.z * .36); if (q) { p.done = 1; p.sw = .5; this.hurt(f, q, 34, w, { k, pierce: .5, thru: .5 }); this.grip(r, p, f, .5, w); break; } } }
        else p.a = Math.max(0, p.a - dt / .35); break; }
      case 'fist': {
        if (go) { p.cd = m.cd; p.sw = .2; p.done = 0; this.emit('stab', { p: this.at(r, p, [0, 0, .6]) }); }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .08); if (live && !p.done) for (const z of [.6, 1.05, 1.5]) { const w = this.at(r, p, [0, .05, z]), q = this.probe(f, w, p.z * .38); if (q) { p.done = 1; const d = this.dir(r, p); this.hurt(f, q, 16, w, { k }); this.push(f, d.x * 4.6, 2, d.z * 4.6); this.push(r, -d.x * 1.6, 0, -d.z * 1.6); this.emit('punch', { p: w }); break; } } }
        else p.a = Math.max(0, p.a - dt / .5); break; }
      case 'claw': {
        if (go) { p.cd = m.cd; p.sw = .3; p.done = 0; this.emit('stab', { p: this.at(r, p, [0, 0, .6]) }); }
        if (p.sw > 0) { p.sw -= dt; p.a = Math.min(1, p.a + dt / .16); const w = this.at(r, p, [0, 0, .85]), q = live && !p.done && this.probe(f, w, p.z * .5); if (q) { p.done = 1; this.hurt(f, q, 9, w, { k }); this.grip(r, p, f, 1.7 * (p.u.dur || 1), w); this.emit('grab', { p: w }); } }
        else if (!p.lock) p.a = Math.max(0, p.a - dt / .4); if (p.lock) { p.a = 1; p.tk = (p.tk || 0) - dt; if (p.tk <= 0) { p.tk = .24; const w = this.at(r, p, [0, 0, .85]); this.hurt(f, this.probe(f, w, p.z * .6) || f, 3.7, w, { tick: 1, k, pierce: .5 }); } } break; }
      case 'flame': case 'freezer': case 'tide': {
        if (!p.on) break; const ice = k === 'freezer', wet = k === 'tide', o = this.at(r, p, [0, .08, .55]), d = this.dir(r, p); this.emit(k, { p: o, d }); p.tk = (p.tk || 0) - dt; if (p.tk > 0 || !live) break;
        for (const s of [.3, .9, 1.6, 2.3]) { const w = V(o.x + d.x * s, Math.max(.4, o.y + d.y * s - s * (o.y > 1 ? .3 : .1)), o.z + d.z * s), q = this.probe(f, w, p.z * .28 + s * .16); if (q) { p.tk = .15; this.hurt(f, q, (p.id === 'front' ? 2.2 : 1.45) * (ice ? .62 : wet ? .5 : 1), w, { tick: 1, pierce: 1, k }); if (wet) { f.wet = 4; f.burn = 0; this.push(f, d.x * 1.15, .1, d.z * 1.15); } else if (ice) f.chill = Math.max(f.chill, 1.4); else f.burn = Math.max(f.burn, 1.8); break; } } break; }
      case 'magnet': {
        if (!p.on || !live) break; const o = this.at(r, p, [0, 0, .5]), d = this.dir(r, p), v = f.body.position.vsub(o), l = v.length(); if (l < 5.5 * p.z && (v.x * d.x + v.z * d.z) / l > .35) { f.mag = this.t; const c = (l < 1.6 ? 9 : 24) / l * f.res * (p.u.pw || 1); f.body.applyForce(V(-v.x * c * f.M, 0, -v.z * c * f.M)); p.tk = (p.tk || 0) - dt; if (l < 2.1 + (f.Z - 1) && p.tk <= 0) { p.tk = .2; f.stun = Math.max(f.stun, .22); this.hurt(f, this.probe(f, o, .5) || f, 1.6, o, { tick: 1, k: 'magnet' }); } this.emit('pull', { a: o, b: f.body.position.clone() }); } break; }
      case 'booster': { if (go) { p.cd = m.cd; r.bst = this.t; r.boost = (p.id !== 'back' ? .22 : .3) * (p.u.dur || 1); p.a = .45; this.emit('boost', { p: this.at(r, p, [0, 0, .7]) }); } p.a = Math.max(0, p.a - dt); if (p.a > 0) this.emit('jet', { p: this.at(r, p, [0, 0, .75]), d: this.fwd(r).negate() }); break; }
      case 'tesla': {
        if (go) { const v = f.body.position.vsub(r.body.position); if (v.length() < 3.6 + (f.Z - 1) * 1.5 && live) { p.cd = m.cd; const l = f.parts.filter(q => q.hp > 0), q = this.rnd() < .5 || !l.length ? f : l[this.rnd() * l.length | 0], w = q === f ? f.body.position.clone() : f.body.pointToWorldFrame(q.lc); this.hurt(f, q, 19, w, { k, pierce: 1 }); f.stun = Math.max(f.stun, f.stun > 1.5 ? 0 : .95); p.a = .3; this.emit('zap', { a: this.at(r, p, [0, .72, 0]), b: w }); } else { p.cd = .5; this.emit('fizz', { p: this.at(r, p, [0, .72, 0]) }); } } p.a = Math.max(0, p.a - dt); break; }
      case 'rockets': { if (go) { p.cd = m.cd; p.q = p.u.n || 4; p.tk = 0; } if (p.q > 0 && (p.tk -= dt) <= 0) { p.tk = .13; p.q--; const s = p.q % 4; const o = this.at(r, p, [(s % 2 ? .15 : -.15), .22 + (s > 1 ? .2 : 0), .45]), d = this.dir(r, p); this.shots.push({ k: 'rocket', r, u: p.u, p: o, v: V(d.x * 6 + (s % 2 ? d.z : -d.z) * 1.4, 2.6, d.z * 6 + (s % 2 ? -d.x : d.x) * 1.4), t: 2.6 }); this.emit('launch', { p: o }); } break; }
      case 'iron': { p.tk = (p.tk || 0) - dt; if (r.stun > 0 || !live || this.over || p.tk > 0) break; for (const x of [-.3, .3]) { const w = this.at(r, p, [x, -.05, .5]), q = this.probe(f, w, p.z * .4); if (!q) continue; const d = this.dir(r, p); p.tk = .15; this.hurt(f, q, 1.3, w, { tick: 1, pierce: 1, k }); f.burn = Math.max(f.burn, .9); this.push(f, d.x * .5, .25, d.z * .5); break; } break; }
      case 'icer': { if (go) { p.cd = m.cd; p.a = 1; const o = this.at(r, p, [0, .2, .6]), d = this.dir(r, p), l = hyp(d.x, d.z) || 1, D = clamp(hyp(f.body.position.x - o.x, f.body.position.z - o.z), 2, 8), v = D / .8; this.shots.push({ k: 'ice', r, u: p.u, p: o, v: V(d.x / l * v, 5.6, d.z / l * v), t: 1.6 }); this.emit('launch', { p: o }); } p.a = Math.max(0, p.a - dt * 3); break; }
      case 'web': { if (go) { p.cd = m.cd; p.a = 1; const o = this.at(r, p, [0, .14, .6]), d = this.aim(r, o, this.dir(r, p)); this.shots.push({ k: 'web', r, u: p.u, p: o, v: d.scale(13), t: .7 }); this.emit('shoot', { p: o }); } p.a = Math.max(0, p.a - dt * 3); break; }
      case 'dragon': { if (go) { p.cd = m.cd; p.a = 1; const o = this.at(r, p, [0, .1, .8]), d = this.aim(r, o, this.dir(r, p)); for (const a of [-.2, 0, .2]) { const [x, , z] = turnY([d.x, 0, d.z], a); this.shots.push({ k: 'fireball', r, u: p.u, p: o.clone(), v: V(x * 12, d.y * 12, z * 12), t: .85 }); } this.emit('fireball', { p: o, d }); } p.a = Math.max(0, p.a - dt * 2); break; }
      case 'cannon': { if (go) { p.cd = m.cd; p.a = 1; const o = this.at(r, p, [0, .16, .8]), d = this.aim(r, o, this.dir(r, p)); this.shots.push({ k: 'ball', r, u: p.u, p: o, v: d.scale(19), t: .75 }); this.push(r, -d.x * 1.9, .2, -d.z * 1.9); this.emit('cannon', { p: o, d }); } p.a = Math.max(0, p.a - dt * 3); break; }
      case 'laser': { if (!p.on) break; const o = this.at(r, p, [0, .13, .62]), d = this.aim(r, o, this.dir(r, p)); let e = null, q = null; for (let s = 0; s < 7.5; s += .3) { e = V(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s); if (live && (q = this.probe(f, e, .18)) || e.y < 0) break; } this.emit('laser', { a: o, b: e }); p.tk = (p.tk || 0) - dt; if (q && p.tk <= 0) { p.tk = .15; this.hurt(f, q, 3.6, e, { tick: 1, k, thru: .5 }); } break; }
      case 'mines': { if (go) { p.cd = m.cd; const o = this.at(r, p, [0, 0, .7]), d = this.dir(r, p), l = this.mines.filter(q => q.r === r); if (l.length > 4) l[0].t = -1; this.mines.push({ r, u: p.u, p: o, v: V(d.x * 3, 3, d.z * 3), t: 22, arm: .7 }); this.emit('launch', { p: o }); } break; }
      case 'bubble': { if (go) { p.cd = m.cd; r.shield = 2 * (p.u.dur || 1); this.emit('bubble', { f: r, p: r.body.position.clone() }); } break; }
      case 'repair': { if (go) { p.cd = m.cd; r.heal = 2.5 * (p.u.dur || 1); this.emit('heal', { f: r, p: r.body.position.clone() }); } p.a = r.heal > 0 ? 1 : 0; break; }
      case 'harpoon': { if (go) { p.cd = m.cd; const o = this.at(r, p, [0, .14, .6]), d = this.aim(r, o, this.dir(r, p)); p.a = 1; this.shots.push({ k: 'harpoon', r, u: p.u, w: p, p: o, v: d.scale(21), t: .42 }); this.emit('shoot', { p: o }); } break; }
    }
  }
  // лёгкая помощь прицелу: если соперник почти на линии, снаряд летит точно в него
  aim(r, o, d) { const f = r.foe, l0 = hyp(d.x, d.z) || 1, x = d.x / l0, z = d.z / l0, v = f.body.position.vsub(o), l = v.length() || 1; if (!f.gone && !f.fell && (v.x * x + v.z * z) / (hyp(v.x, v.z) || 1) > (r.i ? .985 : .95)) return v.scale(1 / l); return V(x, o.y > 1 ? -.05 : 0, z); }
  // удержание: копьё или клешня тянет соперника за собой
  grip(r, p, f, t, w) { p.lock = { f, t, h: f.body.pointToLocalFrame(w) }; }
  locks(dt) { for (const r of this.bots) for (const p of r.parts) if (p.lock) { const L = p.lock, f = L.f; L.t -= dt; const a = this.at(r, p, [0, 0, p.key === 'claw' ? .8 : 1.2]), w = f.body.pointToWorldFrame(L.h), v = a.vsub(w), l = v.length(); if (L.t <= 0 || p.hp <= 0 || r.gone || f.gone || f.fell || r.fell || r.stun > 0 || l > 1.9 * r.Z) { p.lock = null; p.sw = 0; continue; } if (f.Z === 1) f.held = .15; const M = Math.min(f.M, r.M) * 1.1, vx = r.body.velocity.x - f.body.velocity.x, vz = r.body.velocity.z - f.body.velocity.z, F = V((v.x * 70 + vx * 9) * M, 0, (v.z * 70 + vz * 9) * M), c = F.length(), m = M * 46; if (c > m) F.scale(m / c, F); f.body.applyForce(F); r.body.applyForce(F.scale(-.45)); } }
  mine(dt) { for (const m of [...this.mines]) { m.t -= dt; m.arm -= dt; const l = this.void(m.p.x, m.p.z); m.v.y -= 15 * dt; m.p.x += m.v.x * dt; m.p.y += m.v.y * dt; m.p.z += m.v.z * dt; if (m.p.y < .1 && !l) { m.p.y = .1; m.v.set(0, 0, 0); } let hit = m.t <= 0; this.cu = m.u; this.cr = m.r; if (m.arm <= 0) for (const f of this.bots) if (f.team !== m.r.team && !f.gone && !f.fell && f.body.position.y < 1.8 && hyp(f.body.position.x - m.p.x, f.body.position.z - m.p.z) < 1.25 * f.Z) { hit = true; this.hurt(f, this.probe(f, m.p, .5) || f, 21, m.p, { k: 'mine', by: m.r }); f.fly = this.t; this.push(f, (f.body.position.x - m.p.x) * 1.5, 5.4, (f.body.position.z - m.p.z) * 1.5); f.body.angularVelocity.x += this.rnd() * 5 - 2.5; f.body.angularVelocity.z += this.rnd() * 5 - 2.5; } if (hit || m.p.y < -6) { m.dead = 1; this.mines.splice(this.mines.indexOf(m), 1); if (hit) this.emit('boom', { p: m.p }); } } this.cu = null; this.locks(dt); }
  flipUp(r) { const u = this.up(r); if (u.y > .3) return; const f = this.fwd(r); r.body.angularVelocity.set(f.x * 6.4, 0, f.z * 6.4); }
  fly(dt) {
    for (const s of [...this.shots]) {
      const f = s.f && !s.f.gone ? s.f : (s.f = s.r.foe); s.t -= dt; const kill = () => { this.shots.splice(this.shots.indexOf(s), 1); s.dead = 1; if (s.w) s.w.a = 0; }; this.cu = s.u; this.cr = s.r;
      if (s.hook) { const o = this.at(s.r, s.w, [0, .14, .6]); s.p = f.body.pointToWorldFrame(s.hook); s.a = o; const v = o.vsub(s.p), l = v.length(); if (s.t <= 0 || l < .7 || f.gone || s.r.gone || s.w.hp <= 0 || f.fell || s.r.fell) { kill(); continue; } const F = 25 / l * f.res; f.body.applyForce(V(v.x * F * f.M, 0, v.z * F * f.M)); s.r.body.applyForce(V(-v.x * F * .18 * s.r.M, 0, -v.z * F * .18 * s.r.M)); continue; }
      if (s.k === 'rocket') { const g = f.body.position.vsub(s.p); g.normalize(); const k = f.gone ? 0 : dt * 17; s.v.x += g.x * k; s.v.z += g.z * k; s.v.y += (g.y * 14 - 2.5) * dt; const l = s.v.length(); if (l > 9) s.v.scale(9 / l, s.v); }
      s.p = s.p.vadd(s.v.scale(dt)); if (s.k === 'harpoon') s.a = this.at(s.r, s.w, [0, .14, .6]); if (s.k === 'ice') s.v.y -= 14 * dt; const q = !f.gone && !f.fell && this.probe(f, s.p, s.k === 'harpoon' || s.k === 'web' ? .3 : .22);
      if (s.k === 'ice') { if (q || s.t <= 0 || s.p.y < .1) { if (!this.void(s.p.x, s.p.z) || q) { this.emit('freeze', { p: s.p }); const l = f.body.position.distanceTo(s.p); if (!f.gone && !f.fell && l < 2.2 * f.Z) { this.hurt(f, q || f, 21, s.p, { k: 'ice' }); f.chill = Math.max(f.chill, 3); } } kill(); } continue; }
      if (q) { if (s.k === 'harpoon') { this.hurt(f, q, 21, s.p, { k: 'harpoon' }); s.hook = f.body.pointToLocalFrame(s.p); s.t = .85; } else if (s.k === 'web') { this.hurt(f, q, 11, s.p, { k: 'web' }); f.web = 2.1 * (s.u?.dur || 1) * (f.Z > 1 ? .5 : 1); this.emit('web', { p: s.p, f }); kill(); } else if (s.k === 'fireball') { this.hurt(f, q, 13, s.p, { k: 'fireball' }); f.burn = Math.max(f.burn, 2); this.emit('boom', { p: s.p }); kill(); } else if (s.k === 'ball') { this.hurt(f, q, 30, s.p, { k: 'cannon' }); this.push(f, s.v.x * .17, 1, s.v.z * .17, s.p); this.emit('boom', { p: s.p }); kill(); } else { this.hurt(f, q, 15, s.p, { k: 'rocket' }); this.push(f, s.v.x * .13, .9, s.v.z * .13, s.p); this.emit('boom', { p: s.p }); kill(); } }
      else if (s.t <= 0 || s.p.y < .05) { if (s.k !== 'harpoon' && !this.void(s.p.x, s.p.z)) this.emit(s.k === 'web' ? 'dust' : 'boom', { p: s.p }); kill(); }
    } this.cu = null;
  }
  ram(ct, v, e) {
    if (v < 3.2 || this.over || e.gone) return; const a = this.bots[0], w = a.body.position.vadd(ct.bi === a.body ? ct.ri : ct.rj);
    for (const [r, f] of [[a, e], [e, a]]) { if (r.ramT > 0) continue; const d = f.body.position.vsub(r.body.position); d.normalize(); const to = r.body.velocity.dot(d), F = this.fwd(r), face = F.x * d.x + F.z * d.z; r.ramT = .45; if (to < 1.2 && r.boost <= 0) continue; let dmg = (v - 2.4) * 1.5 * clamp(r.M / 90, .7, 1.5); if (r.boost > 0) dmg *= 2;
      const front = this.part(r, 'front'); if (front && front.hp > 0 && (front.key === 'wedge' || front.key === 'iron') && face > .6) { dmg *= 1.4 * (front.u.k || 1); const k = front.u.pw || 1; this.push(f, d.x * 1.8 * k, 2.7 * k, d.z * 1.8 * k, w); } this.hurt(f, this.probe(f, w, .3) || f, Math.min(24, dmg), w, { k: 'ram' }); }
  }
  // опасности арены
  sawAt(i) { const [x, amp, ph] = this.A.saws[i]; return [x, Math.sin(this.t * .75 + ph) * amp]; }
  vent(i) { const c = (this.t + i * 3) % 6; return c < 3.6 ? 0 : c < 4.5 ? 1 : 2; } // 1 греется, 2 горит
  press(i) { const c = (this.t + i * 1.4) % 5.6; return c < 3.6 ? [1, 0] : c < 4.6 ? [1, 1] : c < 4.72 ? [1 - (c - 4.6) / .12, 1] : c < 5 ? [0, 0] : [(c - 5) / .6, 0]; } // [высота, предупреждение]
  tower(i) { const c = (this.t + i * 2.5) % 5; return c < 3.8 ? 0 : 1; }
  hazards(dt) {
    const A = this.A; (this.hs ||= { p: [], t: [], pad: [] });
    for (const r of this.bots) { r.hz = (r.hz || 0) - dt; if (r.gone || r.fell) continue; const b = r.body.position, near = ([x, z], d) => hyp(b.x - x, b.z - z) < d;
      (A.bumpers || []).forEach((q, i) => { r.bt2 = (r.bt2 || 0) - dt; if (r.bt2 <= 0 && b.y < 1.6 && near(q, 1.72)) { r.bt2 = .4; const l = hyp(b.x - q[0], b.z - q[1]) || 1, x = (b.x - q[0]) / l, z = (b.z - q[1]) / l; this.push(r, x * 7, 1.6, z * 7); this.hurt(r, r, 3, V(q[0] + x * .7, .6, q[1] + z * .7), { own: 1, k: 'bump' }); this.emit('bump', { i, p: V(q[0], .8, q[1]) }); } });
      (A.pads || []).forEach((q, i) => { if ((r.pt || 0) < this.t && b.y < 1.3 && near(q, .95)) { r.pt = this.t + 2; const l = hyp(b.x, b.z) || 1, g = A.gravity ? .75 : 1; this.push(r, -b.x / l * 2.6, 7.6 * g, -b.z / l * 2.6); r.body.angularVelocity.x += this.rnd() * 4 - 2; this.emit('pad', { i, p: V(q[0], .2, q[1]) }); } });
      if (r.hz > 0 || b.y > 1.5 * r.Z) continue;
      for (let i = 0; i < (A.saws || []).length; i++) { const [x, z] = this.sawAt(i); if (!r.d.step && near([x, z], 1.9)) { const w = V(x, .3, z), q = this.probe(r, w, .5); if (q) { r.hz = .3; this.hurt(r, q, 4.5, w, { own: 1, k: 'saw' }); this.push(r, (b.x - x) * .8, 1.6, (b.z - z) * .8, w); } } }
      for (let i = 0; i < (A.vents || []).length; i++) if (this.vent(i) === 2 && near(A.vents[i], 1.35)) { r.hz = .2; this.hurt(r, r, 2.4, b.clone(), { own: 1, tick: 1, pierce: 1, k: 'flame' }); r.burn = Math.max(r.burn, .8); } }
    (A.presses || []).forEach((q, i) => { const h = this.press(i)[0], was = this.hs.p[i] ?? 1; this.hs.p[i] = h; if (h < .3 && was >= .3 && was > h) { this.emit('press', { i, p: V(q[0], .1, q[1]) }); for (const r of this.bots) { const b = r.body.position; if (!r.gone && !r.fell && hyp(b.x - q[0], b.z - q[1]) < 1.6 && b.y < 2) { this.hurt(r, r, 26, b.clone(), { own: 1, k: 'press' }); r.stun = Math.max(r.stun, .6); this.push(r, (b.x - q[0]) * 2, -2, (b.z - q[1]) * 2); } } } });
    (A.towers || []).forEach((q, i) => { const c = this.tower(i), was = this.hs.t[i]; this.hs.t[i] = c; if (!c && was) { const r = this.bots.filter(r => !r.gone && !r.fell).map(r => [hyp(r.body.position.x - q[0], r.body.position.z - q[1]), r]).sort((a, b) => a[0] - b[0])[0]; if (r && r[0] < 3.3) { this.hurt(r[1], r[1], 15, r[1].body.position.clone(), { own: 1, pierce: 1, k: 'tesla' }); r[1].stun = Math.max(r[1].stun, .8); this.emit('zap', { a: V(q[0], 2.5, q[1]), b: r[1].body.position.clone() }); } } });
  }

  think(r, dt) {
    const A = r.ai, f = r.foe, b = r.body.position, e = f.body.position, s = A.s, I = r.in; A.t -= dt; A.m = (A.m || 0) - dt;
    const dx = e.x - b.x, dz = e.z - b.z, D = hyp(dx, dz) || 1, F = this.fwd(r), face = (F.x * dx + F.z * dz) / D / (hyp(F.x, F.z) || 1), E = Math.max(.95, D - (r.Z - 1) * 1.25 - (f.Z - 1) * 1.1);
    const has = id => { const p = this.part(r, id); return p && p.hp > 0 && p; }, front = has('front'), gun = r.parts.some(p => p.kind === 'mod' && p.hp > 0 && ['rockets', 'cannon', 'laser', 'mines', 'icer', 'web', 'dragon'].includes(p.key)), armed = r.parts.some(p => p.kind === 'mod' && p.hp > 0 && !['shield', 'booster', 'wedge', 'repair', 'bubble'].includes(p.key)), shy = r.Z === 1 && gun && (!front || ['cannon', 'laser', 'dragon'].includes(front.key));
    if (A.t <= 0) { A.t = .12 + (1 - s) * .38 * this.rnd() + .04; const n = (1 - s) * 1.6; A.ex = e.x + f.body.velocity.x * .25 * s + (this.rnd() - .5) * n; A.ez = e.z + f.body.velocity.z * .25 * s + (this.rnd() - .5) * n; }
    if (A.m <= 0) { const q = this.rnd(); A.mode = q < .16 + (1 - s) * .22 ? 'wide' : q < .3 + (1 - s) * .1 && D < 2.6 ? 'back' : 'go'; A.m = A.mode === 'go' ? 2 + this.rnd() * 2 : .5 + this.rnd() * .8; A.side = this.rnd() < .5 ? -1 : 1; }
    let x = A.ex - b.x, z = A.ez - b.z, l = hyp(x, z) || 1; x /= l; z /= l;
    if (A.mode === 'wide' && D > 1.8) { const c = 1.1 * A.side; [x, z] = [x + z * c, z - x * c]; } else if (A.mode === 'back' && D < 4 || shy && D < 4) { x = -x + z * .6 * A.side; z = -z - x * .6 * A.side; }
    // край, провал и ловушки арены
    const Z = this.A, R0 = hyp(b.x, b.z), bv = r.body.velocity, ice = Z.grip && !r.d.ice, out = (x * b.x + z * b.z) / (R0 || 1), lim = Z.R - 3.1 + (D < 2 && face > .8 ? .5 : 0) - (r.b.drive === 'hover' || ice ? .8 : 0) - (r.Z - 1) * .9; const vo = (bv.x * b.x + bv.z * b.z) / (R0 || 1), lead = (ice ? .6 : .32) * (.4 + s * .6); if (R0 + vo * lead > lim && out > -.3) { const k = clamp((R0 + vo * lead - lim) * 1.3, .3, 3.4); x -= b.x / R0 * k; z -= b.z / R0 * k; }
    if (Z.hole && R0 + vo * .45 < Z.hole + 3) { const k = clamp((Z.hole + 3 - (R0 + vo * .45)) * 1.3, 0, 4) * (.5 + .5 * s), sd = b.x * z - b.z * x > 0 ? 1 : -1; x += b.x / (R0 || 1) * k - b.z / (R0 || 1) * sd * k * .7; z += b.z / (R0 || 1) * k + b.x / (R0 || 1) * sd * k * .7; }
    const shun = (u, v, rad) => { const d = hyp(b.x - u, b.z - v) || 1; if (d < rad) { const k = (rad - d) * 1.1 * s; x += (b.x - u) / d * k; z += (b.z - v) / d * k; } };
    if (!r.d.step) (Z.saws || []).forEach((_, i) => shun(...this.sawAt(i), 2.3)); (Z.vents || []).forEach((q, i) => this.vent(i) && shun(q[0], q[1], 2.6)); (Z.presses || []).forEach((q, i) => this.press(i)[1] && shun(q[0], q[1], 2.9)); (Z.towers || []).forEach((q, i) => this.tower(i) && shun(q[0], q[1], 4)); (Z.bumpers || []).forEach(q => shun(q[0], q[1], 2.2)); for (const q of this.mines) if (q.r.team !== r.team) shun(q.p.x, q.p.z, 2.2);
    l = hyp(x, z) || 1; const gas = .72 + .28 * s; I.x = x / l * gas; I.z = z / l * gas;
    A.f = (A.f || 0) - dt; if (A.f > 0) return; A.f = .06 + (1 - s) * .32 * this.rnd(); if (this.t < .5 + (1 - s)) return; const flipped = this.up(r).y < .2; I.fire = {};
    for (const p of r.parts) if (p.kind === 'mod' && p.hp > 0 && p.m.act) { const d = this.dir(r, p), c = (d.x * dx + d.z * dz) / D, k = p.key; let go = 0;
      if (k === 'hammer' || k === 'czar') go = flipped || E < 2.5 && E > .9 && c > .82; if (k === 'flipper') go = flipped || E < 2.25 && c > .8; if (k === 'spike') go = E < 2.9 && c > .88; if (k === 'fist') go = E < 2.6 && c > .86; if (k === 'claw') go = E < 2.35 && c > .84; if (k === 'freezer' || k === 'tide') go = E < 3.2 && c > .82; if (k === 'cannon') go = E < 9 && c > .985; if (k === 'laser') go = E < 7 && c > .986; if (k === 'mines') go = E < 6 && (c < .2 || E < 2.4); if (k === 'bubble') go = E < 2.6 && r.hp < r.max * .85 || this.shots.some(q => q.r === f); if (k === 'repair') go = r.hp < r.max * .62; if (k === 'flame') go = E < 3.2 && c > .82; if (k === 'magnet') go = E < 5 && c > .6; if (k === 'tesla') go = E < 3.3; if (k === 'rockets') go = E > 2 && c > .5; if (k === 'icer') go = E > 1.6 && E < 8 && c > .94; if (k === 'web') go = E < 7.5 && c > .975; if (k === 'dragon') go = E < 7.5 && c > .96; if (k === 'harpoon') go = E > 2.6 && E < 8 && c > .982; if (k === 'booster') go = face > .95 && E > 2 && E < 6 && R0 < Z.R * .6 && hyp(e.x, e.z) < Z.R * .8 && !Z.hole;
      if (go && (f.fell || f.rise) && !['repair', 'bubble'].includes(k)) go = 0; if (go) I.fire[p.id] = 1; }
    if (!armed && has('back')?.key === 'booster' && face > .9 && R0 < 6 && !Z.hole) I.fire.back = 1;
  }
}
