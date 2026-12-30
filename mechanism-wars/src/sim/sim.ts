/** Единый детерминированный симулятор попытки. Не зависит от DOM, графики и камеры. */
import { ITEM, ITEMS, ORD, RULES, SIM_VERSION, inputs } from '../data/registry';
import { DX, DY, type Defense, type Dir, type MapDef, type Part } from '../data/types';
import { dcos, dsin, hashStr } from './math';
import { VOID, progressAt, terrain, type Terrain } from './terrain';

export const DT = 1 / 60;
const R = RULES.runner, tk = (s: number) => Math.round(s * 60);
const RAD = R.radius, STEP = R.step, G = R.gravity;
// заголовок состояния
export const H = { TICK: 0, STARTED: 1, RESULT: 2, HP: 3, X: 4, Y: 5, Z: 6, VX: 7, VY: 8, EX: 9, EY: 10, VZ: 11, GND: 12, BAL: 13, INV: 14, TAR: 15, SNOW: 16, SKID: 17, SNARE: 18, STUN: 19, FALL: 20, BEST: 21, BESTT: 22, FALLS: 23, CELL: 24, DWELL: 25, SAFEN: 26, SAFE: 27, UX: 35, UY: 36, GZ: 37, FEAR: 38, HITS: 39 } as const;
export const HDR = 40, DS = 16, PS = 14;
const TICK = 0, STARTED = 1, RESULT = 2, HP = 3, X = 4, Y = 5, Z = 6, VX = 7, VY = 8, EX = 9, EY = 10, VZ = 11, GND = 12, BAL = 13, INV = 14, TAR = 15, SNOW = 16, SKID = 17, SNARE = 18, STUN = 19, FALL = 20, BEST = 21, BESTT = 22, FALLS = 23, CELL = 24, DWELL = 25, SAFEN = 26, SAFE = 27, UX = 35, UY = 36, GZ = 37, HITS = 39;
/** Поля прибора. У ящика 5..15: x, y, z, vz, жив, цель x, цель y, скорость, полётная vx, vy. */
export const D = { OUT: 0, IA: 1, IB: 2, PA: 3, PB: 4, C: 5, V: 6, HIT: 7, T: 8, N: 9, AX: 10, AY: 11, ARM: 12, ON: 13, W: 14, Q: 15 } as const;
const OUT = 0, IA = 1, IB = 2, PA = 3, PB = 4, C = 5, V = 6, HIT = 7, T = 8, N = 9, AX = 10, AY = 11, ARM = 12, ON = 13;
export const K = { X: 5, Y: 6, Z: 7, VZ: 8, LIVE: 9, TX: 10, TY: 11, SP: 12, BX: 13, BY: 14, AIR: 15 } as const;
const KX = 5, KY = 6, KZ = 7, KVZ = 8, KLIVE = 9, KTX = 10, KTY = 11, KSP = 12, KBX = 13, KBY = 14, KAIR = 15;
/** Поля снаряда. */
export const P = { TYPE: 0, X: 1, Y: 2, Z: 3, VX: 4, VY: 5, DIST: 6, AGE: 7, SRC: 8, AUX: 9, HIT: 10, TX: 11, TY: 12, BASE: 13 } as const;
const PT = 0, PX = 1, PY = 2, PZ = 3, PVX = 4, PVY = 5, PDIST = 6, PAGE = 7, PSRC = 8, PAUX = 9, PHIT = 10, PTX = 11, PTY = 12, PBASE = 13;
export const enum PK { None, Dart, Cannon, Shell, Snow, Burst, Bullet, Ricochet, Drop, Spot, Disc, Ball }
const enum Ty { crate, stone, gel, ramp, bridge, ice, hay, bumper, grate, foam, piston, belt, spring, fan, magnet, sweeper, hatch, lift, gate, catapult, plate, trip, proximity, impact, timer, delay, toggle, and, or, counter, spikes, saw, hammer, mine, tar, crumble, steam, pendulum, snare, roller, dart, cannon, mortar, snow, gust, burst, tracker, ricochet, paint, disc }
export const enum Res { Run, Finish, Dead, Timeout }
export interface SimEvent { k: string; d: number; x: number; y: number; z: number; v: number; t: number }

const ORDER_OK = ITEMS.map(i => i.id).join() === 'crate,stone,gel,ramp,bridge,ice,hay,bumper,grate,foam,piston,belt,spring,fan,magnet,sweeper,hatch,lift,gate,catapult,plate,trip,proximity,impact,timer,delay,toggle,and,or,counter,spikes,saw,hammer,mine,tar,crumble,steam,pendulum,snare,roller,dart,cannon,mortar,snow,gust,burst,tracker,ricochet,paint,disc';
if (!ORDER_OK) throw new Error('Порядок деталей в items.json не совпадает с симулятором');
const it = ITEM, PIST_EXT = tk(it.piston.active!), PIST_HOLD = 9, PIST_BACK = 27;
const LIMIT = RULES.match.runSeconds * 60, INV_T = tk(R.invulnerable), EXD = R.externalDecel, ECAP = R.externalCap;
const RICO = 8, QCAP = 8;
/** Скорость, дающая заданный отброс при постоянном торможении. */
const kick = (dist: number) => Math.min(ECAP, Math.sqrt(2 * EXD * dist));

export class Sim {
  readonly t: Terrain; readonly w: number; readonly h: number; readonly n: number;
  readonly parts: Part[]; readonly S: Float64Array; readonly U: Uint32Array; readonly init: Float64Array;
  readonly ty: Uint8Array; readonly cell: Int32Array; readonly cx: Float64Array; readonly cy: Float64Array; readonly dir: Uint8Array; readonly base: Float64Array;
  readonly per: Int32Array; readonly warn: Int32Array; readonly act: Int32Array; readonly wired: Uint8Array; readonly prm: Float64Array;
  readonly tx: Float64Array; readonly ty2: Float64Array;
  readonly top: Float64Array; readonly rampDir: Int8Array; readonly rampBase: Float64Array; readonly dyn: Int16Array; readonly thinWall: Uint8Array; readonly bump: Uint8Array;
  readonly floor: Int16Array; readonly sensor: Int16Array; readonly body: Int16Array; readonly ice: Uint8Array;
  readonly wf: Int32Array; readonly wt: Int32Array; readonly crates: number[] = []; readonly fans: number[] = []; readonly magnets: number[] = []; readonly pistons: number[] = []; readonly hazards: number[] = []; readonly active: number[] = []; readonly sources: number[] = [];
  readonly threat: number[][]; readonly off: number; readonly poff: number; readonly np: number; readonly qoff: Int32Array; readonly len: number;
  readonly idx = new Map<number, number>();
  ev: SimEvent[] | null = null;
  /** Источники, чьи срабатывания модель бота ещё не предвидит. */
  blind: Uint8Array | null = null;
  /** Приборы, которые модель бота пока не заметила. */
  mute: Uint8Array | null = null;
  private dx = 0; private dy = 0;

  constructor(map: MapDef, def: Defense) {
    const t = this.t = terrain(map); this.w = t.w; this.h = t.h; const cells = t.w * t.h;
    const parts = this.parts = [...def.parts].sort((a, b) => a.id - b.id), n = this.n = parts.length;
    this.ty = new Uint8Array(n); this.cell = new Int32Array(n); this.cx = new Float64Array(n); this.cy = new Float64Array(n); this.dir = new Uint8Array(n); this.base = new Float64Array(n);
    this.per = new Int32Array(n); this.warn = new Int32Array(n); this.act = new Int32Array(n); this.wired = new Uint8Array(n); this.prm = new Float64Array(n); this.tx = new Float64Array(n); this.ty2 = new Float64Array(n);
    this.top = Float64Array.from(t.level); this.rampDir = Int8Array.from(t.ramp); this.rampBase = Float64Array.from(t.level); this.dyn = new Int16Array(cells).fill(-1);
    this.thinWall = new Uint8Array(cells); this.bump = new Uint8Array(cells); this.floor = new Int16Array(cells).fill(-1); this.sensor = new Int16Array(cells).fill(-1); this.body = new Int16Array(cells).fill(-1); this.ice = new Uint8Array(cells);
    this.threat = Array.from({ length: cells }, () => []); this.qoff = new Int32Array(n).fill(-1);
    for (let c = 0; c < cells; c++) { if (t.surf[c] === 1) this.ice[c] = 1; if (t.surf[c] === 3) this.top[c] += 2; }
    this.top[t.castle] += 1.5;
    let shots = 0, queues = 0;
    parts.forEach((p, i) => {
      this.idx.set(p.id, i); const d = it[p.type], c = p.y * t.w + p.x, y = this.ty[i] = ORD[p.type];
      this.cell[i] = c; this.cx[i] = p.x + .5; this.cy[i] = p.y + .5; this.dir[i] = p.dir;
      if (y === Ty.bridge) { const a = c + DX[p.dir] + DY[p.dir] * t.w; this.top[c] = this.rampBase[c] = t.level[a] > VOID ? t.level[a] : 0; }
      this.per[i] = tk(d.period ?? 0); this.warn[i] = tk(d.warn ?? 0); this.act[i] = tk(d.active ?? 0);
    });
    parts.forEach((p, i) => { this.base[i] = p.type === 'bridge' ? this.top[this.cell[i]] : t.level[this.cell[i]] > VOID ? t.level[this.cell[i]] : this.rampBase[this.cell[i]]; });
    parts.forEach((p, i) => {
      const d = it[p.type], c = this.cell[i], b = this.base[i], y = this.ty[i];
      if (d.layer === 'floor') this.floor[c] = i; if (d.layer === 'sensor') this.sensor[c] = i;
      if (d.layer === 'body') {
        this.body[c] = i;
        if (y === Ty.crate) this.crates.push(i); else if (y === Ty.hay || y === Ty.gate) this.dyn[c] = i; else this.top[c] = b + d.height!;
        if (y === Ty.grate) this.thinWall[c] = 1; if (y === Ty.bumper) this.bump[c] = 1;
      }
      if (y === Ty.ramp) { this.rampDir[c] = p.dir; this.rampBase[c] = b; }
      if (y === Ty.hatch || y === Ty.lift || y === Ty.crumble) this.dyn[c] = i;
      if (y === Ty.ice) this.ice[c] = 1;
      if (y === Ty.fan) this.fans.push(i); if (y === Ty.magnet) this.magnets.push(i); if (y === Ty.piston) this.pistons.push(i);
      if ([Ty.spikes, Ty.saw, Ty.steam, Ty.hammer, Ty.pendulum, Ty.sweeper, Ty.mine].includes(y)) this.hazards.push(i);
      if (![Ty.stone, Ty.gel, Ty.ramp, Ty.bridge, Ty.ice, Ty.hay, Ty.bumper, Ty.grate, Ty.foam, Ty.tar, Ty.crate].includes(y)) this.active.push(i);
      if (y === Ty.plate || y === Ty.trip || y === Ty.proximity || y === Ty.impact) this.sources.push(i);
      const q = p.p, ph = tk(q.phase ?? 0);
      if (y === Ty.timer) this.per[i] = tk(q.seconds ?? 3); if (y === Ty.sweeper) this.per[i] = 216; if (y === Ty.pendulum) this.per[i] = 192; if (y === Ty.lift) this.per[i] = 216;
      this.prm[i] = y === Ty.delay ? tk(q.seconds ?? .5) : y === Ty.proximity ? q.radius ?? 2 : y === Ty.counter ? q.n ?? 2 : ph;
      if (y === Ty.delay) queues++;
      if (d.aimMax) { const a = q.aim ?? [0, -3], r = p.dir === 0 ? a : p.dir === 1 ? [-a[1], a[0]] : p.dir === 2 ? [-a[0], -a[1]] : [a[1], -a[0]]; this.tx[i] = p.x + r[0] + .5; this.ty2[i] = p.y + r[1] + .5; }
      if (d.tab === 'weapons' && y !== Ty.gust) shots += y === Ty.burst ? 3 : y === Ty.paint ? 2 : 2; if (y === Ty.roller) shots += 2;
    });
    const wires = def.wires.filter(w => this.idx.has(w.from) && this.idx.has(w.to)).map(w => [this.idx.get(w.from)!, this.idx.get(w.to)!, w.port] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    this.wf = Int32Array.from(wires, w => w[0]); this.wt = Int32Array.from(wires, w => w[1] * 2 + w[2]); for (const w of wires) this.wired[w[1]] |= 1 << w[2];
    this.off = HDR; this.poff = HDR + n * DS; this.np = shots; let len = this.poff + shots * PS;
    parts.forEach((p, i) => { if (this.ty[i] === Ty.delay) { this.qoff[i] = len; len += 1 + QCAP * 2; } });
    this.len = len; this.S = new Float64Array(len); this.U = new Uint32Array(this.S.buffer);
    for (let i = 0; i < n; i++) for (const c of this.footprint(i)) this.threat[c].push(i);
    this.reset(); this.init = this.S.slice();
  }
  /** Клетки, где прибор способен ударить, столкнуть или убрать опору. */
  footprint(i: number): number[] {
    const r: number[] = [], w = this.w, x = this.cx[i], y = this.cy[i], d = this.dir[i], add = (a: number, b: number) => { const cx = Math.floor(a), cy = Math.floor(b); if (cx >= 0 && cy >= 0 && cx < w && cy < this.h) { const c = cy * w + cx; if (!r.includes(c)) r.push(c); } };
    const line = (n: number, thin: boolean) => { for (let k = 1; k <= n; k++) { const a = x + DX[d] * k, b = y + DY[d] * k; add(a, b); const cx = Math.floor(a), cy = Math.floor(b); if (cx < 0 || cy < 0 || cx >= w || cy >= this.h) break; const c = cy * w + cx; if (this.top[c] > this.base[i] + .7 && !(thin && this.thinWall[c])) { r.pop(); break; } } };
    const disc = (a: number, b: number, rr: number) => { for (let q = Math.floor(b - rr); q <= b + rr; q++) for (let p = Math.floor(a - rr); p <= a + rr; p++) { const ex = Math.max(p - a, 0, a - p - 1), ey = Math.max(q - b, 0, b - q - 1); if (ex * ex + ey * ey < rr * rr * .8) add(p + .5, q + .5); } };
    const id = this.parts[i].type, def = it[id];
    switch (this.ty[i]) {
      case Ty.piston: line(2, false); break; case Ty.fan: line(4, true); break; case Ty.magnet: disc(x, y, 2.5); break; case Ty.sweeper: disc(x, y, 2.1); break;
      case Ty.hammer: line(1, false); break; case Ty.pendulum: { const lx = -DY[d], ly = DX[d]; for (let k = -1; k <= 1; k++) add(x + DX[d] + lx * k, y + DY[d] + ly * k); break; }
      case Ty.roller: case Ty.cannon: case Ty.snow: case Ty.disc: line(def.range!, false); break; case Ty.dart: line(6, true); break; case Ty.ricochet: line(8, false); break;
      case Ty.burst: line(5, true); for (const s of [-1, 1]) { const a = s * .384; const ca = dcos(a), sa = dsin(a), vx = DX[d] * ca - DY[d] * sa, vy = DX[d] * sa + DY[d] * ca; for (let k = 1; k <= 5; k++) add(x + vx * k, y + vy * k); } break;
      case Ty.gust: for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) if (k > 1 || s === 0) add(x + DX[d] * k - DY[d] * s, y + DY[d] * k + DX[d] * s); break;
      case Ty.mortar: disc(this.tx[i], this.ty2[i], .9); break; case Ty.paint: disc(this.tx[i], this.ty2[i], .8); break; case Ty.mine: disc(x, y, 1.2); break; case Ty.tracker: disc(x, y, 5); break;
      case Ty.spikes: case Ty.saw: case Ty.hatch: case Ty.crumble: case Ty.steam: case Ty.snare: case Ty.spring: case Ty.catapult: add(x, y); break;
    }
    return r;
  }
  reset() {
    const S = this.S.fill(0), t = this.t, w = this.w;
    S[HP] = R.hp; S[X] = t.start % w + .5; S[Y] = ((t.start / w) | 0) + .5; S[Z] = S[GZ] = t.level[t.start]; S[GND] = 1; S[CELL] = t.start; S[SAFEN] = 1; S[SAFE] = t.start;
    for (let i = 0; i < this.n; i++) {
      const o = HDR + i * DS, p = this.per[i], y = this.ty[i];
      if (y === Ty.crate) { S[o + KX] = this.cx[i]; S[o + KY] = this.cy[i]; S[o + KZ] = this.base[i]; S[o + KLIVE] = 1; S[o + KTX] = -1; continue; }
      S[o + ARM] = 1; if (y === Ty.hay) S[o + V] = 1;
      if (y === Ty.saw) S[o + V] = this.wired[i] ? 0 : 1;
      if (y === Ty.belt) S[o + V] = 1;
      if (y === Ty.toggle) S[o + V] = this.parts[i].p.initial ? 1 : 0;
      if (y === Ty.mine) S[o + C] = -1;
      if (it[this.parts[i].type].mode === 'pulse') S[o + C] = this.wired[i] || y === Ty.tracker ? -1 : (this.prm[i] + p - 1) % p;
      if (y === Ty.timer) S[o + C] = (18 + this.prm[i] - 1) % p;
      if (y === Ty.sweeper || y === Ty.pendulum) S[o + C] = this.prm[i] % p;
      if (y === Ty.lift) S[o + C] = this.wired[i] ? 0 : this.prm[i] % p;
      if (y === Ty.lift) S[o + V] = this.wired[i] ? 0 : liftAt(S[o + C]);
    }
  }
  restart() { this.S.set(this.init); }
  hash(): number { const u = this.U; let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 0x01000193); h ^= h >>> 13; } return h >>> 0; }
  get result() { return this.S[RESULT] as Res; }
  private emit(k: string, d: number, x: number, y: number, z: number, v = 0) { this.ev!.push({ k, d, x, y, z, v, t: this.S[TICK] }); }

  // ---------- опоры и препятствия ----------
  /** Высота поверхности клетки c в точке. */
  surface(c: number, x: number, y: number): number {
    const i = this.dyn[c];
    if (i >= 0) {
      const o = HDR + i * DS, S = this.S, b = this.base[i];
      switch (this.ty[i]) {
        case Ty.hatch: return S[o + ON] ? VOID : b; case Ty.crumble: return S[o + ON] ? VOID : b;
        case Ty.lift: return b + S[o + V]; case Ty.hay: return S[o + V] ? b + 1 : b; case Ty.gate: return b + 1.3 * (1 - S[o + V]);
      }
    }
    const r = this.rampDir[c]; if (r < 0) return this.top[c];
    const fx = x - c % this.w, fy = y - ((c / this.w) | 0), f = r === 0 ? 1 - fy : r === 1 ? fx : r === 2 ? fy : 1 - fx;
    return this.rampBase[c] + (f < 0 ? 0 : f > 1 ? 1 : f);
  }
  cellAt(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : (y | 0) * this.w + (x | 0); }
  /** Опора под точкой с учётом ящиков. */
  support(x: number, y: number, z: number): number {
    const c = this.cellAt(x, y); let s = c < 0 ? VOID : this.surface(c, x, y);
    for (const i of this.crates) { const o = HDR + i * DS, S = this.S; if (S[o + KLIVE] && Math.abs(S[o + KX] - x) < .47 && Math.abs(S[o + KY] - y) < .47) { const q = S[o + KZ] + 1; if (q <= z + STEP && q > s) s = q; } }
    return s;
  }
  /** Перекрыт ли отрезок стеной. thin: решётка прозрачна. */
  blocked(x0: number, y0: number, x1: number, y1: number, z: number, thin: boolean): boolean {
    const dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(L / .2); const a = this.cellAt(x0, y0), b = this.cellAt(x1, y1);
    for (let k = 1; k < n; k++) { const x = x0 + dx * k / n, y = y0 + dy * k / n, c = this.cellAt(x, y); if (c < 0 || c === a || c === b) continue; if (this.surface(c, x, y) > z && !(thin && this.thinWall[c])) return true; }
    for (const i of this.crates) { const o = HDR + i * DS, S = this.S; if (!S[o + KLIVE] || S[o + KZ] + 1 < z) continue; const t = ((S[o + KX] - x0) * dx + (S[o + KY] - y0) * dy) / (L * L || 1); if (t <= .05 || t >= .95) continue; if (Math.abs(x0 + dx * t - S[o + KX]) < .42 && Math.abs(y0 + dy * t - S[o + KY]) < .42) return true; }
    return false;
  }
  /** Выталкивает бегуна из стен. Возвращает true, если он остался зажат. */
  private resolve(): boolean {
    const S = this.S, w = this.w, air = !S[GND], r = air && S[BAL] ? .12 : air ? .2 : RAD; let hit = false;
    for (let pass = 0; pass < 3; pass++) {
      hit = false; let x = S[X], y = S[Y]; const z = S[Z], home = this.cellAt(x, y), onRamp = !air && home >= 0 && this.rampDir[home] >= 0;
      for (let cy = Math.floor(y - r); cy <= y + r; cy++) for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
        if (cx < 0 || cy < 0 || cx >= w || cy >= this.h) continue; const c = cy * w + cx;
        const qx = x < cx ? cx : x > cx + 1 ? cx + 1 : x, qy = y < cy ? cy : y > cy + 1 ? cy + 1 : y; let ex = x - qx, ey = y - qy; const d2 = ex * ex + ey * ey; if (d2 >= r * r) continue;
        const top = this.surface(c, qx, qy), ref = onRamp ? this.surface(home, qx, qy) : z; if (top <= ref + STEP) continue;
        if (c === home && d2 === 0) { if (top <= z + STEP + .05) continue; // стена выросла под ногами: ближайшая грань
          const l = x - cx, u = y - cy, m = Math.min(l, 1 - l, u, 1 - u); if (m === l) x = cx - r; else if (m === 1 - l) x = cx + 1 + r; else if (m === u) y = cy - r; else y = cy + 1 + r; hit = true; continue; }
        const d = Math.sqrt(d2) || 1; ex /= d; ey /= d; x += ex * (r - d); y += ey * (r - d); this.bounce(ex, ey, this.bump[c]); hit = true;
      }
      for (const i of this.crates) { const o = HDR + i * DS; if (!S[o + KLIVE] || S[o + KZ] + 1 <= z + STEP || S[o + KZ] > z + .9) continue; const q = this.box(x, y, r, S[o + KX], S[o + KY], .46, .46); if (q) { x += this.dx; y += this.dy; this.bounce(this.dx / q, this.dy / q, 0); hit = true; } }
      for (const i of this.pistons) { const o = HDR + i * DS, e = S[o + V]; if (e < .06 || z > this.base[i] + .7) continue; const d = this.dir[i], m = .5 + e / 2, q = this.box(x, y, r, this.cx[i] + DX[d] * m, this.cy[i] + DY[d] * m, DX[d] ? e / 2 : .2, DY[d] ? e / 2 : .2); if (q) { x += this.dx; y += this.dy; this.bounce(this.dx / q, this.dy / q, 0); hit = true; } }
      S[X] = x; S[Y] = y; if (!hit) return false;
    }
    return hit;
  }
  private box(x: number, y: number, r: number, bx: number, by: number, hx: number, hy: number): number {
    const ax = x - bx, ay = y - by, qx = ax < -hx ? -hx : ax > hx ? hx : ax, qy = ay < -hy ? -hy : ay > hy ? hy : ay, ex = ax - qx, ey = ay - qy, d2 = ex * ex + ey * ey; if (d2 >= r * r) return 0;
    if (d2 > 1e-12) { const d = Math.sqrt(d2), k = r - d; this.dx = ex / d * k; this.dy = ey / d * k; return k; }
    const lx = hx - Math.abs(ax), ly = hy - Math.abs(ay); this.dx = this.dy = 0; const k = Math.min(lx, ly) + r; if (lx < ly) this.dx = ax < 0 ? -k : k; else this.dy = ay < 0 ? -k : k; return k;
  }
  private bounce(nx: number, ny: number, rub: number) {
    const S = this.S; let v = S[VX] * nx + S[VY] * ny; if (v < 0) { S[VX] -= v * nx; S[VY] -= v * ny; }
    v = S[EX] * nx + S[EY] * ny; if (v < 0) { const k = rub ? 1 + it.bumper.bounce! : 1; if (rub && v < -.8 && this.ev) this.emit('boing', -1, S[X], S[Y], S[Z], -v); S[EX] -= k * v * nx; S[EY] -= k * v * ny; }
  }
  private hurt(dmg: number, d: number): boolean {
    const S = this.S; if (this.mute && d >= 0 && this.mute[d]) return false; if (S[INV] > 0 || this.t.startZone[this.cellAt(S[X], S[Y])] === 1) return false;
    S[HP] = Math.max(0, S[HP] - dmg); S[INV] = INV_T; S[HITS]++; if (this.ev) this.emit('hit', d, S[X], S[Y], S[Z], dmg); return true;
  }
  private push(nx: number, ny: number, dist: number, d: number) {
    const S = this.S; if (this.mute && d >= 0 && this.mute[d]) return; if (this.t.startZone[this.cellAt(S[X], S[Y])] === 1) return; const k = kick(dist);
    S[EX] += nx * k; S[EY] += ny * k; const m = Math.sqrt(S[EX] * S[EX] + S[EY] * S[EY]); if (m > ECAP) { S[EX] *= ECAP / m; S[EY] *= ECAP / m; } S[STUN] = 14; if (this.ev) this.emit('push', d, S[X], S[Y], S[Z], dist);
  }
  /** Удар по датчику удара в клетке. */
  private poke(c: number) { if (c < 0) return; const i = this.sensor[c]; if (i >= 0 && this.ty[i] === Ty.impact) { const o = HDR + i * DS; if (this.S[o + T] <= 0) { this.S[o + T] = 30; this.S[o + C] = 12; if (this.ev) this.emit('poke', i, this.cx[i], this.cy[i], this.base[i]); } } }
  private occupied(i: number): boolean {
    const S = this.S, x = this.cx[i], y = this.cy[i]; if (!S[FALL] && Math.abs(S[X] - x) < .5 + RAD && Math.abs(S[Y] - y) < .5 + RAD && S[Z] < this.base[i] + 1.2) return true;
    for (const k of this.crates) { const o = HDR + k * DS; if (S[o + KLIVE] && Math.abs(S[o + KX] - x) < .95 && Math.abs(S[o + KY] - y) < .95) return true; } return false;
  }
  private cycle(i: number, o: number, edge: boolean): number {
    const S = this.S; let c = S[o + C]; if (this.wired[i]) { if (c >= 0 && ++c >= this.per[i]) c = -1; if (c < 0 && edge) c = 0; } else c = (c + 1) % this.per[i];
    S[o + C] = c; if (c === 0) S[o + HIT] = 0; return c;
  }
  private shot(k: PK, i: number, vx: number, vy: number, dist: number, z: number, start = .6) {
    const S = this.S; for (let p = 0; p < this.np; p++) { const o = this.poff + p * PS; if (S[o + PT]) continue; const m = Math.sqrt(vx * vx + vy * vy) || 1;
      S[o + PT] = k; S[o + PX] = this.cx[i] + vx / m * start; S[o + PY] = this.cy[i] + vy / m * start; S[o + PZ] = z; S[o + PVX] = vx; S[o + PVY] = vy; S[o + PDIST] = dist; S[o + PAGE] = 0; S[o + PSRC] = i; S[o + PAUX] = 0; S[o + PHIT] = 0; S[o + PTX] = this.tx[i]; S[o + PTY] = this.ty2[i]; S[o + PBASE] = this.base[i];
      if (this.ev) this.emit('fire', i, S[o + PX], S[o + PY], z, k); return; }
  }

  // ---------- шаг ----------
  step(ux: number, uy: number) {
    const S = this.S; if (S[RESULT]) return; ux += 0; uy += 0; let m = ux * ux + uy * uy; if (m > 1) { m = Math.sqrt(m); ux /= m; uy /= m; m = 1; }
    if (!S[STARTED]) { if (m < .0025) return; S[STARTED] = 1; if (this.ev) this.emit('start', -1, S[X], S[Y], S[Z]); }
    S[TICK]++; S[UX] = ux; S[UY] = uy; if (S[INV] > 0) S[INV]--;
    this.devices(); if (this.crates.length) this.moveCrates(); if (this.np) this.projectiles();
    if (S[FALL] > 0) this.falling(); else { this.runner(ux, uy); if (!S[FALL]) this.contacts(); }
    const c = S[FALL] ? -1 : this.cellAt(S[X], S[Y]);
    if (S[HP] <= 0) { S[RESULT] = Res.Dead; if (this.ev) this.emit('dead', -1, S[X], S[Y], S[Z]); }
    else {
      const gx = this.t.goal % this.w + .5 - S[X], gy = ((this.t.goal / this.w) | 0) + .5 - S[Y];
      if (c >= 0 && S[GND] && gx * gx + gy * gy <= R.goalRadius * R.goalRadius && Math.abs(S[Z] - this.t.level[this.t.goal]) < .2) { S[RESULT] = Res.Finish; S[BEST] = 1; S[BESTT] = S[TICK]; if (this.ev) this.emit('finish', -1, S[X], S[Y], S[Z]); }
      else if (S[TICK] >= LIMIT) { S[RESULT] = Res.Timeout; if (this.ev) this.emit('timeout', -1, S[X], S[Y], S[Z]); }
    }
    this.signals();
    if (c >= 0 && S[GND] && S[RESULT] !== Res.Finish) {
      const p = progressAt(this.t, c); if (p > S[BEST]) { S[BEST] = p; S[BESTT] = S[TICK]; }
      if (c !== S[CELL]) { S[CELL] = c; S[DWELL] = 0; } else if (S[DWELL] < 15 && ++S[DWELL] === 15 && this.stable(c)) { const n = S[SAFEN]; if (S[SAFE + (n - 1) % 8] !== c) { S[SAFE + n % 8] = c; S[SAFEN] = n + 1; } }
    }
  }
  /** Устойчивая безопасная опора: открыта, без опасности сейчас и близкого удара. */
  private stable(c: number): boolean {
    if (this.dyn[c] >= 0 || this.top[c] <= VOID || this.body[c] >= 0 && this.ty[this.body[c]] !== Ty.crate) return false;
    if (this.top[c] > this.t.level[c] + .5 && this.t.level[c] > VOID) return false;
    const x = c % this.w + .5, y = ((c / this.w) | 0) + .5, S = this.S;
    for (const i of this.crates) { const o = HDR + i * DS; if (S[o + KLIVE] && Math.abs(S[o + KX] - x) < .8 && Math.abs(S[o + KY] - y) < .8) return false; }
    for (const i of this.threat[c]) { const o = HDR + i * DS, k = S[o + C];
      switch (this.ty[i]) {
        case Ty.saw: case Ty.sweeper: case Ty.pendulum: case Ty.fan: case Ty.magnet: if (S[o + ON]) return false; break;
        case Ty.spring: case Ty.catapult: case Ty.snare: case Ty.spikes: case Ty.steam: case Ty.crumble: return false;
        case Ty.mine: if (k > 0) return false; break;
        default: if (k >= 0 && k < this.warn[i] + this.act[i] + 45) return false;
      } }
    return true;
  }
  private falling() {
    const S = this.S; S[Z] += S[VZ] * DT; S[VZ] -= G * DT; if (--S[FALL] > 0) return;
    let c = this.t.start; const n = S[SAFEN]; for (let k = 1; k <= Math.min(8, n); k++) { const q = S[SAFE + (n - k) % 8]; if (q === this.t.start || this.stable(q)) { c = q; break; } }
    S[X] = c % this.w + .5; S[Y] = ((c / this.w) | 0) + .5; S[Z] = S[GZ] = this.support(S[X], S[Y], 9); S[VX] = S[VY] = S[EX] = S[EY] = S[VZ] = 0; S[GND] = 1; S[BAL] = 0; S[STUN] = S[SNARE] = S[TAR] = S[SNOW] = S[SKID] = 0; S[INV] = tk(R.respawnShield); S[CELL] = c; S[DWELL] = 0;
    if (this.ev) this.emit('respawn', -1, S[X], S[Y], S[Z]);
  }
  private devices() {
    const S = this.S;
    for (const i of this.active) {
      const o = HDR + i * DS, w = this.wired[i], edge = w !== 0 && S[o + IA] === 1 && S[o + PA] === 0, on = !w || S[o + IA] === 1, W = this.warn[i], A = this.act[i];
      switch (this.ty[i]) {
        case Ty.piston: this.piston(i, o, this.cycle(i, o, edge)); break;
        case Ty.belt: { const v = w && S[o + IA] ? -1 : 1; if (v !== S[o + V]) { S[o + V] = v; if (this.ev) this.emit('belt', i, this.cx[i], this.cy[i], this.base[i], v); } break; }
        case Ty.spring: case Ty.catapult: case Ty.snare: if (S[o + T] > 0) S[o + T]--; break;
        case Ty.fan: case Ty.magnet: S[o + ON] = on ? 1 : 0; break;
        case Ty.sweeper: S[o + ON] = on ? 1 : 0; if (on) S[o + C] = (S[o + C] + 1) % this.per[i]; if (S[o + T] > 0) S[o + T]--; break;
        case Ty.hatch: { const c = this.cycle(i, o, edge), v = c >= W && c < W + A ? 1 : 0; if (v !== S[o + ON]) { S[o + ON] = v; if (this.ev) this.emit(v ? 'open' : 'shut', i, this.cx[i], this.cy[i], this.base[i]); } break; }
        case Ty.lift: if (w) S[o + V] = S[o + IA] ? Math.min(1, S[o + V] + DT) : Math.max(0, S[o + V] - DT); else { S[o + C] = (S[o + C] + 1) % this.per[i]; S[o + V] = liftAt(S[o + C]); } break;
        case Ty.gate: { const c = this.cycle(i, o, edge), s = w ? 0 : 30; let v = c >= s && c < s + A ? 1 : 0; if (!v && S[o + V] > 0 && this.occupied(i)) v = 1; if (v !== S[o + ON]) { S[o + ON] = v; if (this.ev) this.emit(v ? 'open' : 'shut', i, this.cx[i], this.cy[i], this.base[i]); } S[o + V] = v ? Math.min(1, S[o + V] + 1 / 12) : Math.max(0, S[o + V] - 1 / 12); break; }
        case Ty.timer: S[o + C] = (S[o + C] + 1) % this.per[i]; break;
        case Ty.impact: if (S[o + T] > 0) S[o + T]--; if (S[o + C] > 0) S[o + C]--; break;
        case Ty.spikes: case Ty.steam: { const c = this.cycle(i, o, edge), v = c >= W && c < W + A ? 1 : 0; if (v !== S[o + ON]) { S[o + ON] = v; if (this.ev && v) this.emit('strike', i, this.cx[i], this.cy[i], this.base[i]); } break; }
        case Ty.saw: S[o + V] = on ? Math.min(1, S[o + V] + 1 / 27) : Math.max(0, S[o + V] - 1 / 12); S[o + ON] = S[o + V] > .95 ? 1 : 0; if (S[o + T] > 0) S[o + T]--; break;
        case Ty.hammer: { const c = this.cycle(i, o, edge), v = c >= W && c < W + A ? 1 : 0; if (v && !S[o + ON]) { this.poke(this.cellAt(this.cx[i] + DX[this.dir[i]], this.cy[i] + DY[this.dir[i]])); if (this.ev) this.emit('strike', i, this.cx[i] + DX[this.dir[i]], this.cy[i] + DY[this.dir[i]], this.base[i]); } S[o + ON] = v; break; }
        case Ty.mine: S[o + ON] = 0; if (S[o + T] > 0) S[o + T]--; if (S[o + C] > 0 && --S[o + C] === 0) { S[o + C] = -1; S[o + ON] = 1; S[o + T] = tk(it.mine.cooldown!); S[o + HIT] = 0; if (this.ev) this.emit('boom', i, this.cx[i], this.cy[i], this.base[i], 1.2); } break;
        case Ty.crumble: if (S[o + C] > 0) { const c = ++S[o + C]; if (c === 43) { S[o + ON] = 1; if (this.ev) this.emit('gone', i, this.cx[i], this.cy[i], this.base[i]); } if (c > 120) { S[o + C] = 0; S[o + ON] = 0; if (this.ev) this.emit('back', i, this.cx[i], this.cy[i], this.base[i]); } } break;
        case Ty.pendulum: { const c = S[o + C], move = on || c % 96 !== 0; S[o + ON] = move ? 1 : 0; if (move) S[o + C] = (c + 1) % this.per[i]; S[o + V] = 1.3 * dcos(S[o + C] * Math.PI / 96); if (S[o + T] > 0) S[o + T]--; break; }
        case Ty.tracker: { let c = S[o + C]; if (c >= 0 && ++c >= this.per[i]) c = -1;
          if (c < 0 && (w ? edge : true)) { const dx = S[X] - this.cx[i], dy = S[Y] - this.cy[i]; if (S[FALL] <= 0 && dx * dx + dy * dy <= 25 && !this.t.startZone[this.cellAt(S[X], S[Y])] && Math.abs(S[Z] - this.base[i]) < 1.2 && !this.blocked(this.cx[i], this.cy[i], S[X], S[Y], this.base[i] + .5, false)) { c = 0; S[o + AX] = S[X]; S[o + AY] = S[Y]; if (this.ev) this.emit('aim', i, S[X], S[Y], S[Z]); } }
          S[o + C] = c; if (c === W) { const dx = S[o + AX] - this.cx[i], dy = S[o + AY] - this.cy[i], m = Math.sqrt(dx * dx + dy * dy) || 1; this.shot(PK.Bullet, i, dx / m * 4, dy / m * 4, 6, this.base[i] + .5); } break; }
        case Ty.roller: if (this.cycle(i, o, edge) === W) this.fire(PK.Ball, i, 2.4, 6, 0); break;
        case Ty.dart: if (this.cycle(i, o, edge) === W) this.fire(PK.Dart, i, 5, 6, .5); break;
        case Ty.cannon: if (this.cycle(i, o, edge) === W) this.fire(PK.Cannon, i, 3, 5, .45); break;
        case Ty.snow: if (this.cycle(i, o, edge) === W) this.fire(PK.Snow, i, 4, 5, .5); break;
        case Ty.ricochet: if (this.cycle(i, o, edge) === W) this.fire(PK.Ricochet, i, 4, RICO, .45); break;
        case Ty.disc: if (this.cycle(i, o, edge) === W) this.fire(PK.Disc, i, 3.8, 4, .45); break;
        case Ty.mortar: if (this.cycle(i, o, edge) === W) this.shot(PK.Shell, i, 0, 0, 0, this.base[i] + 1); break;
        case Ty.paint: if (this.cycle(i, o, edge) === W) this.shot(PK.Drop, i, 0, 0, 0, this.base[i] + 1); break;
        case Ty.burst: if (this.cycle(i, o, edge) === W) { const d = this.dir[i]; for (let s = -1; s <= 1; s++) { const a = s * .3839724354387525, ca = dcos(a), sa = dsin(a); this.shot(PK.Burst, i, (DX[d] * ca - DY[d] * sa) * 4.5, (DX[d] * sa + DY[d] * ca) * 4.5, 5, this.base[i] + .5); } } break;
        case Ty.gust: { const c = this.cycle(i, o, edge), v = c >= W && c < W + A ? 1 : 0; if (v && !S[o + ON] && this.ev) this.emit('fire', i, this.cx[i], this.cy[i], this.base[i] + .5, 0); S[o + ON] = v;
          if (v && !S[o + HIT] && !S[FALL]) { const d = this.dir[i], dx = S[X] - this.cx[i], dy = S[Y] - this.cy[i], L = Math.sqrt(dx * dx + dy * dy), a = (dx * DX[d] + dy * DY[d]) / (L || 1); if (L < 3.5 && a > .866 && Math.abs(S[Z] - this.base[i]) < 1 && !this.blocked(this.cx[i], this.cy[i], S[X], S[Y], this.base[i] + .5, true)) { S[o + HIT] = 1; this.push(dx / L, dy / L, it.gust.push!, i); } } break; }
      }
    }
  }
  private fire(k: PK, i: number, sp: number, range: number, z: number) { const d = this.dir[i]; this.shot(k, i, DX[d] * sp, DY[d] * sp, range - .25, this.base[i] + z); }
  private piston(i: number, o: number, c: number) {
    const S = this.S, W = this.warn[i], d = this.dir[i], b = this.base[i]; S[o + ON] = 0;
    if (c < W) { S[o + V] = 0; return; }
    if (c === W) { let r = 0; for (let k = 1; k <= 2; k++) { const x = this.cx[i] + DX[d] * k, y = this.cy[i] + DY[d] * k, q = this.cellAt(x, y); if (q >= 0 && this.surface(q, x, y) > b + .25) break; r = k; } S[o + AX] = r; S[o + N] = 0; if (this.ev) this.emit('strike', i, this.cx[i] + DX[d], this.cy[i] + DY[d], b); }
    const e = c - W; if (e >= PIST_EXT + PIST_HOLD) { const v = S[o + AX] * (1 - (e - PIST_EXT - PIST_HOLD) / PIST_BACK); S[o + V] = v > 0 ? Math.min(S[o + V], v) : 0; return; } if (e >= PIST_EXT) return;
    S[o + ON] = 1; const prev = S[o + V]; let v = Math.min(S[o + AX], 2 * (e + 1) / PIST_EXT);
    for (const k of this.crates) { const q = HDR + k * DS; if (!S[q + KLIVE] || S[q + KAIR] || Math.abs(S[q + KZ] - b) > .5) continue; const a = (S[q + KX] - this.cx[i]) * DX[d] + (S[q + KY] - this.cy[i]) * DY[d], l = Math.abs((S[q + KX] - this.cx[i]) * DY[d]) + Math.abs((S[q + KY] - this.cy[i]) * DX[d]); if (a < .5 || l > .8 || .5 + v < a - .46) continue;
      if (S[o + N] === k + 1) continue; const cell = Math.max(1, Math.round(a)); if (!S[o + N] && S[q + KTX] < 0 && this.crateFits(k, this.cx[i] + DX[d] * (cell + 1), this.cy[i] + DY[d] * (cell + 1), S[q + KZ])) { S[o + N] = k + 1; S[o + AX] = Math.min(S[o + AX], cell); S[q + KTX] = this.cx[i] + DX[d] * (cell + 1); S[q + KTY] = this.cy[i] + DY[d] * (cell + 1); S[q + KSP] = 2 / PIST_EXT * 60; if (this.ev) this.emit('shove', k, S[q + KX], S[q + KY], S[q + KZ]); } else { S[o + AX] = Math.min(S[o + AX], cell - 1); } v = Math.min(v, S[o + AX]); }
    v = Math.max(prev, v); S[o + V] = v; if (S[FALL] > 0 || S[Z] > b + .8 || S[Z] < b - .6) return;
    const a = (S[X] - this.cx[i]) * DX[d] + (S[Y] - this.cy[i]) * DY[d], l = Math.abs((S[X] - this.cx[i]) * DY[d]) + Math.abs((S[Y] - this.cy[i]) * DX[d]);
    if (a > .3 && l < .46 && a < .5 + v + RAD) {
      if (!S[o + HIT]) { S[o + HIT] = 1; this.hurt(it.piston.damage!, i); this.push(DX[d], DY[d], it.piston.push!, i); }
      const need = .5 + v + RAD - a;
      if (need > 0) { S[X] += DX[d] * need; S[Y] += DY[d] * need; const was = S[o + V]; S[o + V] = 0; this.resolve(); S[o + V] = was;
        // путь, пройденный вместе со штоком, засчитывается в общий отброс
        const e = S[EX] * DX[d] + S[EY] * DY[d]; if (e > 0) { const q = Math.sqrt(Math.max(0, e * e - 2 * EXD * need)); S[EX] += DX[d] * (q - e); S[EY] += DY[d] * (q - e); } }
      const a2 = (S[X] - this.cx[i]) * DX[d] + (S[Y] - this.cy[i]) * DY[d]; if (a2 < .5 + v + RAD - .02) { S[o + V] = Math.max(0, Math.min(v, a2 - .5 - RAD)); S[o + AX] = S[o + V]; }
    }
  }
  private crateFits(k: number, x: number, y: number, z: number): boolean {
    const c = this.cellAt(x, y); if (c < 0) return true; const s = this.surface(c, x, y); if (s > z + .1) return false; if (this.rampDir[c] >= 0) return false; const S = this.S;
    for (const i of this.crates) if (i !== k) { const o = HDR + i * DS; if (S[o + KLIVE] && Math.abs(S[o + KX] - x) < .9 && Math.abs(S[o + KY] - y) < .9 && Math.abs(S[o + KZ] - z) < .9) return false; } return true;
  }
  private moveCrates() {
    const S = this.S;
    for (const i of this.crates) {
      const o = HDR + i * DS; if (!S[o + KLIVE]) continue; const x = S[o + KX], y = S[o + KY], z = S[o + KZ]; let nx = x, ny = y;
      if (S[o + KAIR] === 2) { nx += S[o + KBX] * DT; ny += S[o + KBY] * DT; const c = this.cellAt(nx, ny); if (c >= 0 && this.surface(c, nx, ny) > z + STEP) { S[o + KBX] = S[o + KBY] = 0; nx = x; ny = y; } }
      else if (S[o + KTX] >= 0) { const dx = S[o + KTX] - x, dy = S[o + KTY] - y, d = Math.sqrt(dx * dx + dy * dy), s = S[o + KSP] * DT; if (d <= s) { nx = S[o + KTX]; ny = S[o + KTY]; } else { nx += dx / d * s; ny += dy / d * s; } }
      else if (!S[o + KAIR]) {
        const c = this.cellAt(x, y), f = c < 0 ? -1 : this.floor[c];
        if (f >= 0 && this.ty[f] === Ty.belt && Math.abs(z - this.base[f]) < .2) { const v = S[HDR + f * DS + V] * 1.75 * DT, d = this.dir[f], ax = x + DX[d] * v, ay = y + DY[d] * v; if (this.crateFits(i, ax + DX[d] * .45 * Math.sign(v), ay + DY[d] * .45 * Math.sign(v), z)) { nx = ax; ny = ay; } }
        else if (c >= 0) { const dx = Math.floor(x) + .5 - x, dy = Math.floor(y) + .5 - y, d = Math.sqrt(dx * dx + dy * dy), s = 1.75 * DT; if (d > s) { nx += dx / d * s; ny += dy / d * s; } else if (d > 0) { nx += dx; ny += dy; } }
        if (c >= 0 && f >= 0 && this.ty[f] === Ty.catapult && Math.abs(z - this.base[f]) < .2 && S[HDR + f * DS + T] <= 0 && Math.abs(x - this.cx[f]) < .3 && Math.abs(y - this.cy[f]) < .3) { const d = this.dir[f], vz = Math.sqrt(2 * G * it.catapult.arc!), T0 = 2 * vz / G; S[HDR + f * DS + T] = tk(it.catapult.cooldown!); S[o + KVZ] = vz; S[o + KBX] = DX[d] * 3 / T0; S[o + KBY] = DY[d] * 3 / T0; S[o + KAIR] = 2; if (this.ev) this.emit('launch', f, x, y, z, 3); continue; }
      }
      if (nx !== x || ny !== y) {
        S[o + KX] = nx; S[o + KY] = ny; const rx = S[X], ry = S[Y];
        if (!S[FALL] && Math.abs(rx - nx) < .46 + RAD && Math.abs(ry - ny) < .46 + RAD && S[Z] < z + .8 && S[Z] > z - .9) { const vx = S[VX], vy = S[VY], ex = S[EX], ey = S[EY]; if (this.resolve()) { S[o + KX] = x; S[o + KY] = y; S[X] = rx; S[Y] = ry; if (S[o + KTX] >= 0) S[o + KTX] = -1; } S[VX] = vx; S[VY] = vy; S[EX] = ex; S[EY] = ey; }
        else if (!S[FALL] && Math.abs(rx - nx) < .46 && Math.abs(ry - ny) < .46 && Math.abs(S[Z] - z - 1) < .2) { S[X] += nx - x; S[Y] += ny - y; }
        const c0 = this.cellAt(x, y), c1 = this.cellAt(S[o + KX], S[o + KY]); if (c0 !== c1) this.poke(c1);
        if (S[o + KTX] >= 0 && S[o + KX] === S[o + KTX] && S[o + KY] === S[o + KTY]) S[o + KTX] = -1;
      }
      const c = this.cellAt(S[o + KX], S[o + KY]); let s = c < 0 ? VOID : this.surface(c, S[o + KX], S[o + KY]); if (S[o + KAIR] !== 2 && !S[o + KAIR] && s > z + .5) s = z;
      if (S[o + KAIR]) { S[o + KVZ] -= G * DT; S[o + KZ] += S[o + KVZ] * DT; if (S[o + KZ] <= s && S[o + KVZ] <= 0) { S[o + KZ] = s; S[o + KAIR] = 0; S[o + KVZ] = 0; S[o + KTX] = -1; this.poke(c); if (this.ev) this.emit('thud', i, S[o + KX], S[o + KY], s); } if (S[o + KZ] < -4) { S[o + KLIVE] = 0; if (this.ev) this.emit('lost', i, S[o + KX], S[o + KY], 0); } }
      else if (s < z - .1) { S[o + KAIR] = 1; S[o + KVZ] = 0; } else S[o + KZ] = s;
    }
  }
  private kill(o: number, k: string, c: number) { const S = this.S; if (this.ev) this.emit(k, S[o + PSRC], S[o + PX], S[o + PY], S[o + PZ], S[o + PT]); S[o + PT] = PK.None; this.poke(c); }
  private projectiles() {
    const S = this.S;
    for (let p = 0; p < this.np; p++) {
      const o = this.poff + p * PS, k = S[o + PT]; if (!k) continue; const age = ++S[o + PAGE], src = S[o + PSRC];
      if (k === PK.Shell) { if (age >= 60) { const x = S[o + PTX], y = S[o + PTY], c = this.cellAt(x, y); this.breakHay(c); const g = c < 0 ? 0 : Math.max(0, this.surface(c, x, y)); if (this.ev) this.emit('boom', src, x, y, g, .9); const dx = S[X] - x, dy = S[Y] - y; if (!S[FALL] && dx * dx + dy * dy < 1 && Math.abs(S[Z] - g) < .9) this.hurt(it.mortar.damage!, src); S[o + PT] = 0; this.poke(c); } continue; }
      if (k === PK.Drop) { if (age >= 54) { const c = this.cellAt(S[o + PTX], S[o + PTY]); this.breakHay(c); S[o + PT] = c >= 0 && this.surface(c, S[o + PTX], S[o + PTY]) > VOID ? PK.Spot : PK.None; S[o + PAGE] = 0; S[o + PBASE] = c < 0 ? 0 : this.surface(c, S[o + PTX], S[o + PTY]); if (this.ev) this.emit('splat', src, S[o + PTX], S[o + PTY], S[o + PBASE]); this.poke(c); } continue; }
      if (k === PK.Spot) { if (age >= 120) S[o + PT] = PK.None; else { const dx = S[X] - S[o + PTX], dy = S[Y] - S[o + PTY]; if (S[GND] && !S[FALL] && dx * dx + dy * dy < .64 && Math.abs(S[Z] - S[o + PBASE]) < .3) S[SKID] = 12; } continue; }
      let vx = S[o + PVX], vy = S[o + PVY]; const x0 = S[o + PX], y0 = S[o + PY];
      if (k === PK.Ball) {
        for (const i of this.magnets) if (S[HDR + i * DS + ON]) { const dx = this.cx[i] - x0, dy = this.cy[i] - y0, L = Math.sqrt(dx * dx + dy * dy); if (L < 2.5 && L > .3 && !this.blocked(x0, y0, this.cx[i], this.cy[i], S[o + PZ] + .3, false)) { vx += dx / L * 1.2; vy += dy / L * 1.2; } }
        const f = this.cellAt(x0, y0); if (f >= 0 && this.floor[f] >= 0 && this.ty[this.floor[f]] === Ty.belt) { const q = this.floor[f], v = S[HDR + q * DS + V] * 1.75; vx += DX[this.dir[q]] * v; vy += DY[this.dir[q]] * v; }
      }
      const x1 = x0 + vx * DT, y1 = y0 + vy * DT; S[o + PDIST] -= Math.sqrt(vx * vx + vy * vy) * DT; const c0 = this.cellAt(x0, y0), c1 = this.cellAt(x1, y1), small = k === PK.Dart || k === PK.Burst || k === PK.Snow;
      if (c1 >= 0 && this.t.startZone[c1]) { this.kill(o, 'puff', -1); continue; }
      let z = S[o + PZ], top = c1 < 0 ? VOID : this.surface(c1, x1, y1); if (k === PK.Ball && S[o + PAUX] === 0) { if (top <= z + STEP && top > z - .25) S[o + PZ] = z = top; else if (top <= z - .25) S[o + PAUX] = 1; }
      if (k === PK.Ball && S[o + PAUX] > 0) { z -= S[o + PAUX] * .06; S[o + PAUX] += .9; S[o + PZ] = z; if (top > VOID && z <= top) { S[o + PZ] = z = top; S[o + PAUX] = 0; } if (z < -3) { this.kill(o, 'lost', -1); continue; } }
      const wall = c1 >= 0 && c1 !== this.cell[src] && top > (k === PK.Ball ? z + STEP : z) && !(small && this.thinWall[c1]);
      let crate = -1; for (const i of this.crates) { const q = HDR + i * DS; if (S[q + KLIVE] && Math.abs(S[q + KX] - x1) < .5 && Math.abs(S[q + KY] - y1) < .5 && z > S[q + KZ] - .3 && z < S[q + KZ] + 1) crate = i; }
      // попадание в бегуна по отрезку
      if (!S[FALL] && z < S[Z] + .95 && z > S[Z] - .35 && S[o + PHIT] !== S[o + PAUX] + 1) {
        const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, tt = Math.max(0, Math.min(1, ((S[X] - x0) * dx + (S[Y] - y0) * dy) / L2)), ex = S[X] - x0 - dx * tt, ey = S[Y] - y0 - dy * tt, rr = RAD + (k === PK.Ball ? .28 : k === PK.Cannon ? .2 : k === PK.Disc ? .26 : .12);
        if (ex * ex + ey * ey < rr * rr) {
          const m = Math.sqrt(vx * vx + vy * vy) || 1, dmg = it[this.parts[src].type].damage!; const hurt = this.hurt(dmg, src);
          if (k === PK.Cannon || k === PK.Ball) this.push(vx / m, vy / m, .8, src); if (k === PK.Snow && hurt) S[SNOW] = tk(it.snow.linger!);
          if (k === PK.Ball || k === PK.Disc) S[o + PHIT] = S[o + PAUX] + 1; else { this.kill(o, 'puff', this.cellAt(x1, y1)); continue; }
        }
      }
      if (crate >= 0) { if (k === PK.Cannon) { S[HDR + crate * DS + KLIVE] = 0; if (this.ev) this.emit('break', crate, x1, y1, z); } this.kill(o, 'puff', c1); continue; }
      if (wall) {
        const b = this.body[c1]; if (b >= 0 && this.ty[b] === Ty.hay) { this.breakHay(c1); this.kill(o, 'puff', c1); continue; }
        if ((k === PK.Ricochet && !S[o + PAUX]) || (k === PK.Ball && this.bump[c1])) { const side = c0 >= 0 && ((c0 / this.w) | 0) === ((c1 / this.w) | 0); if (side) S[o + PVX] = -S[o + PVX]; else S[o + PVY] = -S[o + PVY]; if (k === PK.Ball) { S[o + PVX] *= .85; S[o + PVY] *= .85; } else S[o + PAUX] = 1; S[o + PHIT] = 0; if (this.ev) this.emit('ding', src, x0, y0, z); this.poke(c1); continue; }
        if (k === PK.Disc && !S[o + PAUX]) { S[o + PAUX] = 1; S[o + PVX] = -vx; S[o + PVY] = -vy; S[o + PDIST] = 4 - S[o + PDIST]; if (this.ev) this.emit('ding', src, x0, y0, z); continue; }
        this.kill(o, 'puff', c1); continue;
      }
      S[o + PX] = x1; S[o + PY] = y1; if (c0 !== c1 && z < (c1 < 0 ? 0 : top) + .7) this.poke(c1);
      if (S[o + PDIST] <= 0) { if (k === PK.Disc && !S[o + PAUX]) { S[o + PAUX] = 1; S[o + PVX] = -vx; S[o + PVY] = -vy; S[o + PDIST] = 4; } else this.kill(o, 'puff', -1); }
    }
  }
  private breakHay(c: number) { if (c < 0) return; const b = this.body[c]; if (b >= 0 && this.ty[b] === Ty.hay && this.S[HDR + b * DS + V]) { this.S[HDR + b * DS + V] = 0; if (this.ev) this.emit('break', b, this.cx[b], this.cy[b], this.base[b]); } }
  /** Снос лентой, ветром и магнитом в текущей точке: складывается в dx, dy. */
  private drift() {
    const S = this.S, x = S[X], y = S[Y], z = S[Z], c = this.cellAt(x, y); this.dx = this.dy = 0; if (c < 0 || this.t.startZone[c]) return;
    this.dx = this.t.fx[c]; this.dy = this.t.fy[c]; const f = this.floor[c];
    if (S[GND] && f >= 0 && this.ty[f] === Ty.belt && Math.abs(z - this.base[f]) < .2) { const v = S[HDR + f * DS + V] * it.belt.speed!, d = this.dir[f]; this.dx += DX[d] * v; this.dy += DY[d] * v; }
    for (const i of this.fans) if (S[HDR + i * DS + ON]) { const d = this.dir[i], rx = x - this.cx[i], ry = y - this.cy[i], a = rx * DX[d] + ry * DY[d], l = Math.abs(rx * DY[d]) + Math.abs(ry * DX[d]); if (a > .4 && a <= 4.5 && l <= .5 && z > this.base[i] - .5 && z < this.base[i] + 1.6 && !this.blocked(this.cx[i], this.cy[i], x, y, this.base[i] + .5, true)) { const v = it.fan.speed! * (1 - .3 * (a - .5) / 4); this.dx += DX[d] * v; this.dy += DY[d] * v; } }
    for (const i of this.magnets) if (S[HDR + i * DS + ON]) { const rx = this.cx[i] - x, ry = this.cy[i] - y, L = Math.sqrt(rx * rx + ry * ry); if (L <= 2.5 && L > .2 && Math.abs(z - this.base[i]) < 1.5 && !this.blocked(x, y, this.cx[i], this.cy[i], this.base[i] + .5, false)) { const v = it.magnet.speed! * (1 - .3 * L / 2.5); this.dx += rx / L * v; this.dy += ry / L * v; } }
  }
  private runner(ux: number, uy: number) {
    const S = this.S, c = this.cellAt(S[X], S[Y]), f = c < 0 ? -1 : this.floor[c], gnd = S[GND] === 1, onF = gnd && f >= 0 && Math.abs(S[Z] - this.base[f]) < .2, fy = onF ? this.ty[f] : -1;
    const ice = gnd && c >= 0 && this.ice[c] === 1, gel = fy === Ty.gel; if (fy === Ty.tar) { if (S[TAR] < 60 && this.ev) this.emit('sticky', f, S[X], S[Y], S[Z]); S[TAR] = tk(it.tar.linger!); } if (fy === Ty.foam) S[TAR] = S[SNOW] = 0;
    let k = 1; if (gel) k = it.gel.slow!; if (S[TAR] > 0) { S[TAR]--; k = Math.min(k, it.tar.slow!); } if (S[SNOW] > 0) { S[SNOW]--; k = Math.min(k, it.snow.slow!); } const skid = S[SKID] > 0; if (skid) S[SKID]--;
    let tx = ux * R.speed * k, ty = uy * R.speed * k; if (S[STUN] > 0) { S[STUN]--; tx *= .3; ty *= .3; } if (S[SNARE] > 0) { S[SNARE]--; tx = ty = 0; if (gnd) S[VX] = S[VY] = 0; }
    if (!S[BAL]) {
      const dx = tx - S[VX], dy = ty - S[VY], m = Math.sqrt(dx * dx + dy * dy), slower = tx * tx + ty * ty < S[VX] * S[VX] + S[VY] * S[VY] - 1e-9;
      const a = (!gnd ? 9 : skid ? (slower ? 2.6 : 4) : ice ? (slower ? R.speed * R.speed / (2 * it.ice.slide!) : 7) : slower ? R.decel : R.accel) * DT; if (m <= a) { S[VX] = tx; S[VY] = ty; } else { S[VX] += dx / m * a; S[VY] += dy / m * a; }
    }
    const em = Math.sqrt(S[EX] * S[EX] + S[EY] * S[EY]); if (em > 0) { const dec = EXD * (gnd ? (ice || skid ? .55 : 1) : .35) * DT, q = em <= dec ? 0 : (em - dec) / em; S[EX] *= q; S[EY] *= q; }
    this.drift(); let ex = S[EX] + this.dx, ey = S[EY] + this.dy; const et = Math.sqrt(ex * ex + ey * ey); if (et > ECAP) { ex *= ECAP / et; ey *= ECAP / et; } if (gel) { ex *= 1 - it.gel.damp!; ey *= 1 - it.gel.damp!; }
    const mx = (S[VX] + ex) * DT, my = (S[VY] + ey) * DT, sub = mx * mx + my * my > .0121 ? 2 : 1;
    for (let q = 0; q < sub; q++) { S[X] += mx / sub; S[Y] += my / sub; this.resolve(); }
    const s = this.support(S[X], S[Y], S[Z]);
    if (gnd) { if (s >= S[Z] - .26) { S[Z] = S[GZ] = s; } else { S[GND] = 0; S[VZ] = 0; } }
    if (!S[GND]) {
      S[VZ] -= G * DT; S[Z] += S[VZ] * DT;
      if (S[VZ] <= 0 && S[Z] <= s && S[Z] > s - .7) { const drop = -S[VZ]; S[Z] = S[GZ] = s; S[VZ] = 0; S[GND] = 1; S[BAL] = 0; const c1 = this.cellAt(S[X], S[Y]); this.poke(c1); const g = this.floor[c1]; if (g >= 0 && this.ty[g] === Ty.foam) { S[VX] = S[VY] = S[EX] = S[EY] = 0; S[TAR] = S[SNOW] = 0; if (this.ev) this.emit('soft', g, S[X], S[Y], S[Z], drop); } else if (this.ev) this.emit('land', -1, S[X], S[Y], S[Z], drop); }
      else if (S[Z] < -.75 && s <= VOID || S[Z] < -1.5) { S[HP] = Math.max(0, S[HP] - R.fallDamage); S[FALLS]++; S[FALL] = tk(R.respawnDelay); S[EX] = S[EY] = 0; if (this.ev) this.emit('fall', -1, S[X], S[Y], S[Z], R.fallDamage); }
    }
    const c2 = this.cellAt(S[X], S[Y]); if (c2 !== c && c2 >= 0 && S[EX] * S[EX] + S[EY] * S[EY] > 2.2) this.poke(c2);
  }
  /** Бросок по дуге к центру целевой клетки. */
  private launch(i: number, o: number) {
    const S = this.S, d = this.dir[i], t = it[this.parts[i].type], arc = t.arc!, n = t.range!, vz = Math.sqrt(2 * G * arc), gx = this.cx[i] + DX[d] * n, gy = this.cy[i] + DY[d] * n, c = this.cellAt(gx, gy); let h = c < 0 ? VOID : this.surface(c, gx, gy) - S[Z]; if (h < -2 || h > arc - .1) h = 0;
    const T0 = (vz + Math.sqrt(vz * vz - 2 * G * h)) / G; S[VX] = (gx - S[X]) / T0; S[VY] = (gy - S[Y]) / T0; S[VZ] = vz; S[GND] = 0; S[BAL] = 1; S[EX] = S[EY] = 0; S[SNARE] = 0; S[o + T] = tk(t.cooldown!); S[o + ARM] = 0; if (this.ev) this.emit('launch', i, S[X], S[Y], S[Z], n);
  }
  private contacts() {
    const S = this.S, x = S[X], y = S[Y], z = S[Z], c = this.cellAt(x, y), gnd = S[GND] === 1, f = c < 0 ? -1 : this.floor[c];
    // пружина и доска трамплина приподняты: падающий бегун задевает их раньше грунта
    if (f >= 0 && !gnd && !S[BAL] && S[VZ] < 0 && z - this.base[f] < .36 && z >= this.base[f] && (this.ty[f] === Ty.spring || this.ty[f] === Ty.catapult)) { const o = HDR + f * DS; if (S[o + T] <= 0 && S[o + ARM] && Math.abs(x - this.cx[f]) < .46 && Math.abs(y - this.cy[f]) < .46) { this.launch(f, o); return; } }
    if (f >= 0 && gnd && Math.abs(z - this.base[f]) < .2) { const o = HDR + f * DS;
      switch (this.ty[f]) {
        case Ty.spring: case Ty.catapult: if (S[o + T] <= 0 && S[o + ARM] && Math.abs(x - this.cx[f]) < .42 && Math.abs(y - this.cy[f]) < .42) { this.launch(f, o); return; } break;
        case Ty.snare: if (S[o + T] <= 0 && S[o + ARM] && Math.abs(x - this.cx[f]) < .4 && Math.abs(y - this.cy[f]) < .4) { S[o + ARM] = 0; S[o + T] = tk(it.snare.hold! + it.snare.cooldown!); S[SNARE] = tk(it.snare.hold!); if (this.ev) this.emit('snare', f, x, y, z); } break;
        case Ty.mine: if (S[o + C] < 0 && S[o + T] <= 0 && S[o + ARM]) { S[o + C] = tk(it.mine.fuse!); S[o + ARM] = 0; if (this.ev) this.emit('fuse', f, this.cx[f], this.cy[f], z); } break;
        case Ty.crumble: if (S[o + C] === 0 && S[o + ARM]) { S[o + C] = 1; S[o + ARM] = 0; if (this.ev) this.emit('crack', f, this.cx[f], this.cy[f], z); } break;
      } }
    for (const i of this.active) { const q = this.ty[i]; if ((q === Ty.spring || q === Ty.catapult || q === Ty.snare || q === Ty.mine || q === Ty.crumble) && (i !== f || !gnd)) S[HDR + i * DS + ARM] = 1; }
    for (const i of this.hazards) {
      const o = HDR + i * DS; if (!S[o + ON]) continue; const rx = x - this.cx[i], ry = y - this.cy[i], b = this.base[i];
      switch (this.ty[i]) {
        case Ty.spikes: if (!S[o + HIT] && Math.abs(rx) < .56 && Math.abs(ry) < .56 && z < b + .4 && z > b - .3 && this.hurt(it.spikes.damage!, i)) S[o + HIT] = 1; break;
        case Ty.steam: if (!S[o + HIT] && Math.abs(rx) < .5 && Math.abs(ry) < .5 && z < b + .5 && z > b - .3) { S[o + HIT] = 1; this.hurt(it.steam.damage!, i); S[VZ] = Math.sqrt(2 * G * it.steam.arc!); S[GND] = 0; S[BAL] = 0; if (this.ev) this.emit('launch', i, x, y, z, 0); } break;
        case Ty.saw: { const L2 = rx * rx + ry * ry, r = it.saw.radius! + RAD; if (L2 < r * r && z < b + .5 && z > b - .3 && S[o + T] <= 0) { const L = Math.sqrt(L2) || 1; this.hurt(it.saw.damage!, i); this.push(rx / L, ry / L, it.saw.push!, i); S[o + T] = 30; } break; }
        case Ty.hammer: { const d = this.dir[i], ax = rx - DX[d], ay = ry - DY[d]; if (!S[o + HIT] && Math.abs(ax) < .58 && Math.abs(ay) < .58 && z < b + 1 && z > b - .3) { S[o + HIT] = 1; this.hurt(it.hammer.damage!, i); } break; }
        case Ty.mine: { const L2 = rx * rx + ry * ry; if (L2 < 1.44 && z < b + .8 && z > b - .5) { this.hurt(it.mine.damage!, i); const L = Math.sqrt(L2) || 1; if (L > .15) this.push(rx / L, ry / L, .5, i); } break; }
        case Ty.pendulum: { const d = this.dir[i], lx = -DY[d], ly = DX[d], v = S[o + V], ax = rx - DX[d] - lx * v, ay = ry - DY[d] - ly * v; if (S[o + T] <= 0 && ax * ax + ay * ay < .29 && z < b + .85 && z > b - .5) { const s = S[o + C] < 96 ? -1 : 1; this.hurt(it.pendulum.damage!, i); this.push(lx * s, ly * s, it.pendulum.push!, i); S[o + T] = 40; } break; }
        case Ty.sweeper: { const a = S[o + C] * Math.PI * 2 / 216, ax = dcos(a), ay = dsin(a), al = rx * ax + ry * ay, la = -rx * ay + ry * ax; if (S[o + T] <= 0 && al > .3 && al < 2.1 && Math.abs(la) < .4 && z < b + .75 && z > b - .5 && !this.blocked(this.cx[i], this.cy[i], x, y, b + .5, false)) { this.push(-ay, ax, it.sweeper.push!, i); S[o + T] = 40; } break; }
      }
    }
  }
  private signals() {
    const S = this.S, x = S[X], y = S[Y], z = S[Z], fall = S[FALL] > 0;
    for (const i of this.active) {
      const o = HDR + i * DS; let v = 0;
      switch (this.ty[i]) {
        case Ty.plate: { const px = this.cx[i], py = this.cy[i], b = this.base[i]; if (!fall && S[GND] && Math.abs(x - px) < .48 && Math.abs(y - py) < .48 && Math.abs(z - b) < .2) v = 1; else { for (const k of this.crates) { const q = HDR + k * DS; if (S[q + KLIVE] && !S[q + KAIR] && Math.abs(S[q + KX] - px) < .5 && Math.abs(S[q + KY] - py) < .5) { v = 1; break; } } if (!v) for (let p = 0; p < this.np; p++) { const q = this.poff + p * PS; if (S[q + PT] === PK.Ball && Math.abs(S[q + PX] - px) < .5 && Math.abs(S[q + PY] - py) < .5) { v = 1; break; } } } if (this.ev && v !== S[o + OUT]) this.emit(v ? 'press' : 'release', i, px, py, b); break; }
        case Ty.proximity: { const dx = x - this.cx[i], dy = y - this.cy[i], r = this.prm[i]; v = !fall && dx * dx + dy * dy <= r * r && Math.abs(z - this.base[i]) < 1.8 ? 1 : 0; break; }
        case Ty.trip: { const d = this.dir[i], beam = (px: number, py: number, pz: number, rr: number) => { const rx = px - this.cx[i], ry = py - this.cy[i], a = rx * DX[d] + ry * DY[d]; return a > .4 && a < 5.5 && Math.abs(rx * DY[d]) + Math.abs(ry * DX[d]) < rr && pz < this.base[i] + .6 && pz > this.base[i] - .7 && !this.blocked(this.cx[i], this.cy[i], px, py, this.base[i] + .4, true); };
          if (!fall && beam(x, y, z, RAD)) v = 1; else { for (const k of this.crates) { const q = HDR + k * DS; if (S[q + KLIVE] && beam(S[q + KX], S[q + KY], S[q + KZ], .45)) { v = 1; break; } } if (!v) for (let p = 0; p < this.np; p++) { const q = this.poff + p * PS; if (S[q + PT] === PK.Ball && beam(S[q + PX], S[q + PY], S[q + PZ], .28)) { v = 1; break; } } } break; }
        case Ty.impact: v = S[o + C] > 0 ? 1 : 0; break;
        case Ty.timer: v = S[o + C] < 18 ? 1 : 0; break;
        case Ty.delay: { const q = this.qoff[i], a = S[o + IA]; let n = S[q]; if (a !== S[o + PA] && n < QCAP) { S[q + 1 + n * 2] = S[TICK] + this.prm[i]; S[q + 2 + n * 2] = a; S[q] = ++n; } v = S[o + OUT]; while (n > 0 && S[q + 1] <= S[TICK]) { v = S[q + 2]; for (let k = 1; k < n * 2 - 1; k++) S[q + k] = S[q + k + 2]; S[q + n * 2 - 1] = S[q + n * 2] = 0; S[q] = --n; } break; }
        case Ty.toggle: if (S[o + IA] && !S[o + PA]) S[o + V] = 1 - S[o + V]; v = S[o + V]; break;
        case Ty.and: v = S[o + IA] && S[o + IB] ? 1 : 0; break;
        case Ty.or: v = S[o + IA] || S[o + IB] ? 1 : 0; break;
        case Ty.counter: if (S[o + T] > 0) S[o + T]--; if (S[o + IA] && !S[o + PA] && ++S[o + N] >= this.prm[i]) { S[o + N] = 0; S[o + T] = 18; } v = S[o + T] > 0 ? 1 : 0; break;
        default: S[o + PA] = S[o + IA]; continue;
      }
      if (this.ev && v && !S[o + OUT]) this.emit('signal', i, this.cx[i], this.cy[i], this.base[i]);
      S[o + OUT] = v; S[o + PA] = S[o + IA]; S[o + PB] = S[o + IB];
    }
    const wf = this.wf, wt = this.wt, bl = this.blind; for (let k = 0; k < wf.length; k++) { const a = wf[k]; if (bl && bl[a]) continue; S[HDR + (wt[k] >> 1) * DS + IA + (wt[k] & 1)] = S[HDR + a * DS + OUT]; }
  }
}
export function liftAt(c: number): number { return c < 48 ? 0 : c < 108 ? (c - 48) / 60 : c < 156 ? 1 : 1 - (c - 156) / 60; }
export const simHash = () => hashStr(SIM_VERSION + JSON.stringify(ITEMS.map(i => [i.id, i.cost, i.period, i.damage, i.push])) + JSON.stringify(RULES.runner)).toString(16);
export type { Dir };
export { inputs };
