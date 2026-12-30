/** Лучевой поиск по настоящему симулятору: каждый узел — полное состояние мира. */
import { ITEM } from '../data/registry';
import type { InputRun } from '../data/types';
import { D, DS, H, HDR, Res, type Sim } from '../sim/sim';
import { VOID } from '../sim/terrain';
import type { Nav } from './nav';

const Q = .7071;
/** Восемь направлений и остановка; команды округлены до сотых, как при записи. */
export const DIRS: [number, number][] = [[0, 0], [0, -100], [71, -71], [100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71]];
export interface Node { s: Float64Array; score: number; togo: number; parent: Node | null; ax: number; ay: number; depth: number }
export interface SearchOpt { width: number; macro: number; depth: number; hpw: number; minHp?: number; noFall?: boolean; relative?: boolean; stall?: number; cap?: number; endTick?: number; lead?: [number, number]; goalTogo?: number }
export const isStateful = (t: string) => ['piston', 'hatch', 'gate', 'spikes', 'hammer', 'steam', 'roller', 'dart', 'cannon', 'mortar', 'snow', 'gust', 'burst', 'tracker', 'ricochet', 'paint', 'disc', 'mine', 'crumble', 'snare', 'spring', 'catapult', 'toggle', 'counter', 'crate', 'hay', 'lift', 'belt'].includes(t);

export class Beam {
  private free: Float64Array[] = []; private stateful: number[] = []; ticks = 0;
  constructor(readonly sim: Sim) { sim.parts.forEach((p, i) => { const contact = ITEM[p.type].mode === 'contact' || ['crate', 'hay', 'toggle', 'counter', 'tracker'].includes(p.type); if (contact || sim.wired[i] && isStateful(p.type)) this.stateful.push(i); }); }
  private take(): Float64Array { return this.free.pop() ?? new Float64Array(this.sim.len); }
  private key(): number {
    const S = this.sim.S; let h = Math.imul((S[H.X] * 3 | 0) * 97 + (S[H.Y] * 3 | 0), 0x9e3779b1); h = Math.imul(h ^ (Math.max(0, S[H.Z] + 1) * 2 | 0) ^ (S[H.HP] >> 3) << 4 ^ (S[H.FALL] > 0 ? 512 : 0), 0x85ebca6b);
    for (const i of this.stateful) { const o = HDR + i * DS, c = S[o + D.C]; h = Math.imul(h ^ (c < 0 ? 63 : c >> 3) ^ (S[o + D.V] * 4 | 0) << 6 ^ (S[o + D.T] > 0 ? 1 << 12 : 0) ^ S[o + D.N] << 13, 0x01000193); h ^= h >>> 15; }
    return h;
  }
  /** Штраф за близкий край и начавшееся предупреждение. */
  risk(): number {
    const sim = this.sim, S = sim.S; if (!S[H.GND] || S[H.FALL]) return 0; const x = S[H.X], y = S[H.Y], c = sim.cellAt(x, y); if (c < 0) return 0; let r = 0;
    for (let k = 0; k < 4; k++) { const a = x + (k & 1 ? .36 : -.36), b = y + (k & 2 ? .36 : -.36), q = sim.cellAt(a, b); if (q < 0 || sim.top[q] <= VOID && sim.rampDir[q] < 0) r += .05; }
    for (const i of sim.threat[c]) { const q = S[HDR + i * DS + D.C]; if (sim.warn[i] > 0 && q >= 0 && q < sim.warn[i]) r += .14; }
    return r;
  }
  /** Ищет лучший план из состояния from. Возвращает узел финиша либо лучший лист. */
  *run(from: Float64Array, nav: Nav, o: SearchOpt): Generator<number, { best: Node | null; done: boolean; dead: boolean }> {
    const sim = this.sim, S = sim.S, root: Node = { s: this.take(), score: 0, togo: 0, parent: null, ax: o.lead?.[0] ?? 0, ay: o.lead?.[1] ?? 0, depth: 0 }; root.s.set(from);
    let layer: Node[] = [root], bestTogo = Infinity, since = 0; const used: Node[] = [root], cap = o.cap ?? (o.width >= 24 ? 3 : 2); let budget = 0;
    const finish = (n: Node | null, done: boolean, dead = false) => { const keep = new Set<Node>(); for (let q = n; q; q = q.parent) keep.add(q); for (const u of used) if (!keep.has(u) && u.s.length) { this.free.push(u.s); u.s = EMPTY; } return { best: n, done, dead }; };
    for (let d = 1; d <= o.depth; d++) {
      const kids = new Map<number, Node>(); let fin: Node | null = null;
      for (const p of layer) {
        const pS = p.s, c0 = sim.cellAt(pS[H.X], pS[H.Y]), flying = pS[H.BAL] === 1 || pS[H.FALL] > 0 || pS[H.SNARE] > o.macro; const acts: [number, number][] = [];
        if (flying) acts.push([0, 0]); else {
          let fx = 0, fy = 0; if (c0 >= 0) { let q = nav.ahead(c0); if (q < 0 && c0 === sim.t.goal) q = c0; if (q >= 0) { fx = q % sim.w + .5 - pS[H.X]; fy = ((q / sim.w) | 0) + .5 - pS[H.Y]; const m = Math.sqrt(fx * fx + fy * fy) || 1; fx /= m; fy /= m; acts.push([Math.round(fx * 100), Math.round(fy * 100)]); } }
          if (o.relative && (fx || fy)) { acts.push([0, 0]); for (const [a, b] of [[Q, Q], [Q, -Q], [0, 1], [0, -1], [-1, 0]]) acts.push([Math.round((fx * a - fy * b) * 100), Math.round((fx * b + fy * a) * 100)]); } else acts.push(...DIRS);
        }
        for (const [ax, ay] of acts) {
          S.set(pS); for (let k = 0; k < o.macro && !S[H.RESULT]; k++) sim.step(ax / 100, ay / 100); this.ticks += o.macro; budget += o.macro;
          const res = S[H.RESULT]; if (res === Res.Dead || res === Res.Timeout) continue; if (S[H.HP] < (o.minHp ?? 1)) continue; if (o.noFall && S[H.FALLS] > from[H.FALLS]) continue; if (o.endTick && res !== Res.Finish && S[H.TICK] > o.endTick) continue;
          let togo = 0; if (res !== Res.Finish) { if (S[H.FALL] > 0) { const c = this.lastSafe(); togo = nav.togo(c % sim.w + .5, ((c / sim.w) | 0) + .5) + S[H.FALL] / 60 + .3; } else if (S[H.BAL]) { const vz = S[H.VZ], z = S[H.Z] - S[H.GZ], tl = Math.max(0, (vz + Math.sqrt(Math.max(0, vz * vz + 32 * Math.max(0, z)))) / 16); togo = nav.togo(S[H.X] + S[H.VX] * tl, S[H.Y] + S[H.VY] * tl) + tl; } else togo = nav.togo(S[H.X], S[H.Y]) + (S[H.SNARE] > 0 ? S[H.SNARE] / 60 : 0); }
          const turn = p.parent || o.lead ? (Math.abs(ax - p.ax) + Math.abs(ay - p.ay)) * .00012 : 0; const score = togo + (100 - S[H.HP]) * o.hpw + S[H.FALLS] * 1.5 + (p.score - p.togo - (100 - pS[H.HP]) * o.hpw - pS[H.FALLS] * 1.5) + this.risk() * .5 + turn;
          if (res === Res.Finish) { const sc = score + S[H.TICK] * .02; if (!fin || sc < fin.score) { if (!fin) { fin = { s: this.take(), score: sc, togo: 0, parent: p, ax, ay, depth: d }; used.push(fin); } fin.s.set(S); fin.score = sc; fin.parent = p; fin.ax = ax; fin.ay = ay; } continue; }
          const k = this.key(), e = kids.get(k); if (e && e.score <= score) continue; if (e) { e.s.set(S); e.score = score; e.togo = togo; e.parent = p; e.ax = ax; e.ay = ay; } else { const n: Node = { s: this.take(), score, togo, parent: p, ax, ay, depth: d }; n.s.set(S); kids.set(k, n); }
        }
        if (budget > 6000) { yield this.ticks; budget = 0; }
      }
      if (fin) { for (const k of kids.values()) this.free.push(k.s); return finish(fin, true); }
      const all = [...kids.values()].sort((a, b) => a.score - b.score), count = new Map<number, number>(), next: Node[] = [];
      for (const n of all) { const c = ((n.s[H.X] * 1.5 | 0) * 64 + (n.s[H.Y] * 1.5 | 0)) * 32 + (n.s[H.HP] >> 3) * 2 + (n.s[H.INV] > 12 ? 1 : 0), q = count.get(c) ?? 0; if (next.length < o.width && q < cap) { count.set(c, q + 1); next.push(n); used.push(n); } else this.free.push(n.s); }
      if (!next.length) return finish(layer[0] === root ? null : layer[0], false, true); layer = next;
      let mt = Infinity; for (const n of next) if (n.togo < mt) mt = n.togo; if (mt < bestTogo - .05) { bestTogo = mt; since = 0; } else if (++since > (o.stall ?? 1e9)) return finish(next[0], false);
      if (o.goalTogo !== undefined && mt <= o.goalTogo) { return finish(next.find(n => n.togo <= o.goalTogo!)!, true); }
    }
    return finish(layer[0], false);
  }
  release(n: Node | null) { for (let q = n; q; q = q.parent) if (q.s.length) { this.free.push(q.s); q.s = EMPTY; } }
  private lastSafe() { const S = this.sim.S, n = S[H.SAFEN]; return S[H.SAFE + (n - 1) % 8]; }
}
const EMPTY = new Float64Array(0);
export function planOf(n: Node | null, macro: number): InputRun[] { const r: InputRun[] = []; for (let q = n; q && q.parent; q = q.parent) r.push([macro, q.ax, q.ay]); return packRuns(r.reverse()); }
export function packRuns(r: InputRun[]): InputRun[] { const o: InputRun[] = []; for (const [n, x, y] of r) { const l = o[o.length - 1]; if (l && l[1] === x && l[2] === y) l[0] += n; else o.push([n, x, y]); } return o; }
/** Проигрывает поток команд с нулевого тика. every: шаг записи контрольных сумм. */
export function play(sim: Sim, runs: readonly InputRun[], sums?: number[], every = 30): void { sim.restart(); const S = sim.S; for (const [n, x, y] of runs) for (let k = 0; k < n; k++) { if (S[H.RESULT]) return; sim.step(x / 100, y / 100); if (sums && S[H.TICK] % every === 0) sums.push(sim.hash()); } if (sums) sums.push(sim.hash()); }
