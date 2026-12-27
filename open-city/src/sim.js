// Мир: реквизит, поломки, обломки, струи, ремонт, погода и часы. Рисование и звук читают очередь событий.
import { City, PT, WATER, RZ0, RZ1 } from './city.js';
import { G, R, clamp, lerp, damp } from './core.js';
const { min, max, abs, hypot, sin, cos } = Math;
export class Sim {
  constructor(seed, low) {
    this.city = new City(seed); this.water = WATER; this.low = low; this.ev = []; this.t = 0; this.clock = 9.2; this.day = 1; this.debris = []; this.jets = []; this.fires = []; this.maxDeb = low ? 120 : 250; this.broken = 0; this.propsDirty = 1; this.puddles = [];
    this.weather = { k: 'clear', rain: 0, fog: 0, cloud: .25, wet: 0, wind: .3, next: 2.5 }; this.people = null; this.cars = null; this.player = null; this.law = null; this.noise = []; this.stats = { broken: 0 };
    const c = this.pc = new Map(); for (const s of this.city.spots) if (s.k === 'pipe') { const k = (s.x / 10 | 0) + ',' + (s.z / 10 | 0); (c.get(k) || c.set(k, []).get(k)).push(s); }
  }
  emit(k, o) { if (this.ev.length < 400) this.ev.push({ k, ...o }); }
  night() { const h = this.clock; return h < 5.5 || h >= 21 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 19.5 ? (h - 19.5) / 1.5 : 0; }
  // коэффициент поверхности из таблицы падений
  surface(x, z) { if (z > RZ0 && z < RZ1) return .45; const t = this.city.type(x, z); return t === 2 || t === 7 ? .9 : t === 4 ? .95 : 1; }
  softOf(id) { const c = this.city, r = c.ref[id]; if (r < 0) return 1; const t = c.props[r].t; return t === 'awning' || t === 'stall' ? .6 : t === 'bush' ? .7 : t === 'bin' ? .6 : 1; }
  grab(x, z) { return this.weather.wet > .4 ? .72 : 1; }
  cap(id) { const r = this.city.ref[id]; return r < 0 ? 1e9 : PT[this.city.props[r].t].cap || 1e9; }
  hitProp(i, v, mass, vel, body) { if (i < 0) return false; const p = this.city.props[i]; if (!p || !p.up) return false; const d = PT[p.t]; const need = body ? (d.glass ? 3 : d.m < 50 ? 6 : d.m < 100 && mass > 50 ? 8.5 : 1e9) : d.v; if (v < need) return false; this.breakProp(p, vel, v, mass); return true; }
  breakProp(p, vel = { x: 0, y: 0, z: 0 }, v = 5, mass = 80) {
    if (!p.up) return; const d = PT[p.t], c = this.city; p.up = false; p.at = this.abs(); c.f[p.col] &= ~1; this.propsDirty = 1; this.stats.broken++; const k = clamp(mass / (mass + d.m), .15, .9), vx = vel.x * k, vz = vel.z * k, s = abs(sin(p.a)) > .7, w = s ? p.d : p.w, dp = s ? p.w : p.d;
    if (d.glass) { this.emit('glass', { x: p.x, y: p.y + p.h / 2, z: p.z, w, h: p.h, d: dp, vx, vz }); this.loud(p.x, p.z, 26, 'glass'); return p; }
    this.emit('crash', { x: p.x, y: p.y + p.h * .4, z: p.z, m: d.m, v, t: p.t });
    if (p.t === 'ac' || p.t === 'sign' || p.t === 'cam') this.chunk({ x: p.x, y: p.y + p.h / 2, z: p.z, hx: w / 2, hy: p.h / 2, hz: dp / 2, c: p.c, m: d.m, vx: vx + sin(p.a) * .6, vy: 0, vz: vz + cos(p.a) * .6, heavy: 1 });
    else if (['lamp', 'tl', 'tree', 'pine', 'umb'].includes(p.t)) { this.chunk({ x: p.x, y: p.y + p.h / 2 + .2, z: p.z, hx: .13, hy: p.h / 2 * (p.t.length === 4 && p.t !== 'lamp' ? .9 : 1), hz: .13, c: p.t === 'tree' || p.t === 'pine' ? 0x6b4f38 : p.c, m: d.m, vx, vy: 1, vz, top: 1 }); if (p.t === 'tree' || p.t === 'pine') for (let i = 0; i < 4; i++) this.chunk({ x: p.x + R.r(-1, 1), y: p.y + 3.4 + R() * 1.6, z: p.z + R.r(-1, 1), hx: .7, hy: .55, hz: .7, c: p.c, m: 20, vx: vx * .8 + R.r(-1, 1), vy: 1, vz: vz * .8 + R.r(-1, 1), leaf: 1 }); }
    else for (let i = 0; i < d.n; i++) { const a = R.r(.12, .3) * w + .04, b = R.r(.1, .28) * p.h + .03, e = R.r(.12, .3) * dp + .04; this.chunk({ x: p.x + R.r(-.5, .5) * w, y: p.y + R.r(.1, .95) * p.h, z: p.z + R.r(-.5, .5) * dp, hx: max(.03, a), hy: max(.03, b), hz: max(.03, e), c: R() < .7 ? p.c : 0xd8d2c4, m: d.m / d.n, vx: vx * R.r(.5, 1.2) + R.r(-1.4, 1.4), vy: R.r(1, 3.2) + v * .12, vz: vz * R.r(.5, 1.2) + R.r(-1.4, 1.4) }); }
    if (p.t === 'hydrant') this.jets.push({ x: p.x, y: p.y + .3, z: p.z, t: 240 }), this.puddles.push({ x: p.x, z: p.z, r: 1, t: 400 }); if (p.t === 'tl') { const n = c.nodes[p.node]; n.ok = false; } this.loud(p.x, p.z, 22, 'crash'); return p;
  }
  loud(x, z, r, k) { this.noise.push({ x, z, r, k, t: this.t }); }
  chunk(o) { const D = this.debris; if (D.length >= this.maxDeb) { let i = D.findIndex(d => d.sleep); D.splice(i < 0 ? 0 : i, 1); } o.vy ||= 0; o.ax = R.r(-1, 1); o.ay = R.r(-1, 1); o.az = R.r(-1, 1); const n = hypot(o.ax, o.ay, o.az) || 1; o.ax /= n; o.ay /= n; o.az /= n; o.w = o.top ? 0 : R.r(-5, 5); o.r = 0; if (o.top) { const h = hypot(o.vx, o.vz) || 1; o.ax = o.vz / h; o.ay = 0; o.az = -o.vx / h; if (!o.vx && !o.vz) o.ax = 1; o.w = .6 + min(3, h * .4); } o.t = 0; o.sleep = false; D.push(o); return o; }
  stepDebris(dt) {
    const c = this.city; for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.t += dt; if (d.t > (d.leaf ? 40 : 90)) { const P = this.player; if (!P || hypot(P.x - d.x, P.z - d.z) > 30) { this.debris.splice(i, 1); continue; } } if (d.sleep) continue; d.vy -= G * dt * (d.leaf ? .55 : 1);
      const px = d.x, py = d.y, pz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += d.w * dt; const h = d.top ? max(.14, d.hy * abs(cos(d.r))) : min(d.hx, d.hy, d.hz) + .02;
      if (d.top) { d.w += sin(d.r) * 4 * dt * Math.sign(d.w || 1) + dt * .8; if (d.r > 1.5) { d.r = 1.52; d.w = 0; } }
      const f = c.floor(d.x, d.z, py + .25, .1); if (d.y - h < f) { const v = -d.vy; d.y = f + h; if (v > 3 && d.m > 15) this.emit('thud', { x: d.x, y: d.y, z: d.z, v, m: d.m }); if (v > 6 && d.heavy) { const id = c.fid; if (id >= 0 && c.ref[id] >= 0) this.hitProp(c.ref[id], v, d.m * 6, d); this.loud(d.x, d.z, 20, 'crash'); } d.vy = v > 1.5 ? v * .22 : 0; d.vx *= .62; d.vz *= .62; if (!d.top) d.w *= .5; if (hypot(d.vx, d.vz) < .3 && !d.vy && (!d.top || d.r > 1.45)) d.sleep = true; if (z0(d.z)) d.sleep = d.y < WATER - 3; }
      else { const w = c.near(d.x - .05, d.z - .05, d.x + .05, d.z + .05); for (const id of w) { const k = id * 6, B = c.b; if (d.y > B[k + 1] && d.y < B[k + 4] && !(c.f[id] & 24)) { const ox = px <= B[k] || px >= B[k + 3]; if (ox) { d.vx *= -.3; d.x = px; } else { d.vz *= -.3; d.z = pz; } break; } } }
      if (d.y < WATER && z0(d.z)) { d.vx *= .97; d.vz *= .97; d.vy *= .9; if (py >= WATER) this.emit('splash', { x: d.x, z: d.z, v: abs(d.vy) }); }
      if (d.m > 12 && hypot(d.vx, d.vy, d.vz) > 5) this.strike(d); }
  }
  strike(d) { const v = hypot(d.vx, d.vy, d.vz), t = this.people ? this.people.near(d.x, d.z, 1) : []; for (const p of t) if (p !== d.by && d.y > p.y - .2 && d.y < p.y + 2 && !p.down()) { p.struck({ x: d.vx * .5, y: 0, z: d.vz * .5 }, d.y > p.y + 1.45 ? 0 : 1, v * clamp(d.m / 30, .4, 1.15), 'Удар обломком', d.by); d.vx *= .3; d.vz *= .3; d.vy *= .3; } const P = this.player; if (P && P !== d.by && !P.car && hypot(P.x - d.x, P.z - d.z) < .55 && d.y > P.y - .2 && d.y < P.y + 1.95 && d.t > .25) { P.struck({ x: d.vx * .5, y: 0, z: d.vz * .5 }, d.y > P.y + 1.45 ? 0 : 1, v * clamp(d.m / 30, .4, 1.15), 'Удар обломком'); d.vx *= .2; d.vz *= .2; d.vy *= .2; } }
  abs() { return this.day * 24 + this.clock; }
  heal(px, pz, seen) { let ch = 0; const now = this.abs(); for (const p of this.city.props) if (!p.up && now - p.at > PT[p.t].heal && hypot(p.x - px, p.z - pz) > 45 && !(seen && seen(p.x, p.z))) { p.up = true; this.city.f[p.col] |= 1; ch = 1; if (p.t === 'tl') { const n = this.city.nodes[p.node]; n.ok = n.tl.every(q => q.up); } } if (ch) this.propsDirty = 1; }
  time(dt) {
    this.t += dt; const day = this.clock >= 6 && this.clock < 21; this.clock += dt / 120; if (this.clock >= 24) { this.clock -= 24; this.day++; } const w = this.weather; w.next -= dt / 120;
    if (w.next < 0) { const r = R(); w.k = w.k === 'rain' || w.k === 'storm' ? (r < .7 ? 'clouds' : 'clear') : r < .42 ? 'clear' : r < .68 ? 'clouds' : r < .85 ? 'rain' : r < .93 ? 'storm' : 'fog'; w.next = R.r(2, 6); this.emit('weather', { w: w.k }); }
    const T = { clear: [0, 0, .2, .3], clouds: [0, .1, .75, .45], rain: [.6, .3, 1, .6], storm: [1, .45, 1, 1], fog: [0, 1, .8, .1] }[w.k], k = .12; w.rain = damp(w.rain, T[0], k, dt); w.fog = damp(w.fog, T[1], k, dt); w.cloud = damp(w.cloud, T[2], k, dt); w.wind = damp(w.wind, T[3], k, dt); w.wet = clamp(w.wet + (w.rain > .15 ? w.rain * dt * .04 : -dt * .004), 0, 1); if (w.k === 'storm' && R() < dt * .05) this.emit('bolt', { d: R.r(.3, 3) });
    for (let i = this.jets.length - 1; i >= 0; i--) if ((this.jets[i].t -= dt) < 0) this.jets.splice(i, 1); for (let i = this.puddles.length - 1; i >= 0; i--) { const p = this.puddles[i]; p.t -= dt; p.r = min(6, p.r + dt * .12); if (p.t < 0) this.puddles.splice(i, 1); } this.noise = this.noise.filter(n => this.t - n.t < .6);
  }
  pipes(x, z, r) { const o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = this.pc.get((x / 10 | 0) + i + ',' + ((z / 10 | 0) + j)); if (l) for (const s of l) if (hypot(s.x - x, s.z - z) < r) o.push(s); } return o; }
}
const z0 = z => z > RZ0 && z < RZ1;
