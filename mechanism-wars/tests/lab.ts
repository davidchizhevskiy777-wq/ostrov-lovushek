import { cleanParams } from '../src/data/registry';
import type { Defense, Dir, MapDef, Params, Part } from '../src/data/types';
import { D, DS, H, HDR, K, Sim, type SimEvent } from '../src/sim/sim';
/** Полигон 15×15: ровная трава, пропасть справа (x ≥ 12) и ров в строке 3 у x 0..2. */
export const LAB: MapDef = { id: 'lab', name: 'Полигон', feature: '', icon: '', theme: 'meadow', w: 15, h: 15, start: [7, 13], goal: [7, 1], flows: [], rows: Array.from({ length: 15 }, (_, y) => [...'000000000000...'].map((c, x) => y === 3 && x < 3 ? '.' : c).join('')) };
type Q = [type: string, x: number, y: number, dir?: Dir, p?: Params];
export const def = (q: Q[], wires: [number, number, (0 | 1)?][] = []): Defense => ({ parts: q.map((a, i): Part => ({ id: i + 1, type: a[0], x: a[1], y: a[2], dir: a[3] ?? 0, p: cleanParams(a[0], a[4]) })), wires: wires.map(w => ({ from: w[0], to: w[1], port: w[2] ?? 0 })) });
export class Lab {
  sim: Sim; ev: SimEvent[] = [];
  constructor(q: Q[], wires: [number, number, (0 | 1)?][] = [], map = LAB) { this.sim = new Sim(map, def(q, wires)); this.sim.ev = this.ev; this.S[H.STARTED] = 1; }
  get S() { return this.sim.S; } get x() { return this.S[H.X]; } get y() { return this.S[H.Y]; } get z() { return this.S[H.Z]; } get hp() { return this.S[H.HP]; }
  put(x: number, y: number, z = 0) { this.S[H.X] = x; this.S[H.Y] = y; this.S[H.Z] = this.S[H.GZ] = z; this.S[H.VX] = this.S[H.VY] = this.S[H.EX] = this.S[H.EY] = this.S[H.VZ] = 0; this.S[H.GND] = 1; return this; }
  go(n: number, ux = 0, uy = 0, each?: (l: Lab) => void) { for (let i = 0; i < n; i++) { this.sim.step(ux, uy); each?.(this); } return this; }
  dev(id: number, f: keyof typeof D) { return this.S[HDR + (id - 1) * DS + D[f]]; }
  crate(id: number, f: keyof typeof K) { return this.S[HDR + (id - 1) * DS + K[f]]; }
  has(k: string, d?: number) { return this.ev.some(e => e.k === k && (d === undefined || e.d === d - 1)); }
  count(k: string, d?: number) { return this.ev.filter(e => e.k === k && (d === undefined || e.d === d - 1)).length; }
}
