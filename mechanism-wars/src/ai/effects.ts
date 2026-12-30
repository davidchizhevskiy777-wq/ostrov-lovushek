/** Что деталь делает с бегуном в каждой клетке. Выводится из общих свойств каталога, без готовых связок. */
import { ITEM } from '../data/registry';
import { DX, DY, type Part } from '../data/types';
import type { Sim } from '../sim/sim';
import { VOID } from '../sim/terrain';

export interface Effect { c: number; dmg: number; dx: number; dy: number; hold: number; slow: number; fall: number; duty: number }
export function effectsOf(sim: Sim, i: number): Effect[] {
  const p = sim.parts[i], d = ITEM[p.type], w = sim.w, r: Effect[] = [], ux = DX[p.dir], uy = DY[p.dir]; const cells = sim.threat.length ? footprintOf(sim, i) : [];
  // вероятность зацепить бегуна, который пересекает клетку не останавливаясь
  const duty = p.type === 'mine' || p.type === 'crumble' ? .06 : p.type === 'tracker' ? .05 : p.type === 'pendulum' ? .42 : p.type === 'sweeper' ? .6 : d.mode === 'pulse' ? Math.min(1, ((d.active ?? 0) + (d.radius ? .65 : .4)) / (d.period ?? 1)) : 1;
  for (const c of cells) {
    const e: Effect = { c, dmg: d.damage ?? 0, dx: 0, dy: 0, hold: 0, slow: 0, fall: 0, duty }; const x = c % w - p.x, y = ((c / w) | 0) - p.y, L = Math.sqrt(x * x + y * y) || 1;
    switch (p.type) {
      case 'piston': case 'gust': case 'cannon': case 'roller': e.dx = ux * d.push!; e.dy = uy * d.push!; break;
      case 'fan': e.dx = ux * .9; e.dy = uy * .9; break; case 'magnet': e.dx = -x / L * .7; e.dy = -y / L * .7; break;
      case 'sweeper': e.dx = -y / L * d.push!; e.dy = x / L * d.push!; break; case 'pendulum': e.dx = -uy * .8; e.dy = ux * .8; break;
      case 'spring': case 'catapult': e.dx = ux * d.range!; e.dy = uy * d.range!; break;
      case 'hatch': case 'crumble': e.fall = 1; break; case 'snare': e.hold = d.hold!; break; case 'snow': case 'paint': e.slow = .35; break;
    }
    r.push(e);
  }
  const here = p.y * w + p.x; if (p.type === 'belt') r.push({ c: here, dmg: 0, dx: ux, dy: uy, hold: 0, slow: 0, fall: 0, duty: 1 }); if (p.type === 'gel' || p.type === 'tar') r.push({ c: here, dmg: 0, dx: 0, dy: 0, hold: 0, slow: .45, fall: 0, duty: 1 }); if (p.type === 'ice') r.push({ c: here, dmg: 0, dx: 0, dy: 0, hold: 0, slow: 0, fall: 0, duty: 1 });
  return r;
}
const footprintOf = (sim: Sim, i: number) => sim.footprint(i);
export interface Link { a: number; b: number; k: 'push' | 'hold' | 'wire' | 'edge' }
/** Зависимые связки: первый прибор физически приводит бегуна ко второму, держит его там или запускает сигналом. */
export function linksOf(sim: Sim, seen: (c: number) => number): Link[] {
  const r: Link[] = [], n = sim.n, w = sim.w, haz = new Map<number, number[]>(), eff = sim.parts.map((_, i) => effectsOf(sim, i)); const hurts = (e: Effect) => e.dmg > 0 || e.fall > 0;
  eff.forEach((l, i) => { for (const e of l) if (hurts(e)) { const q = haz.get(e.c); if (q) { if (!q.includes(i)) q.push(i); } else haz.set(e.c, [i]); } }); const add = (a: number, b: number, k: Link['k']) => { if (a !== b && !r.some(q => q.a === a && q.b === b)) r.push({ a, b, k }); };
  for (let i = 0; i < n; i++) for (const e of eff[i]) { if (seen(e.c) <= .02) continue; const x = e.c % w, y = (e.c / w) | 0;
    if (e.dx || e.dy) { const tx = Math.round(x + e.dx), ty = Math.round(y + e.dy); if (tx < 0 || ty < 0 || tx >= w || ty >= sim.h) { add(i, -1, 'edge'); continue; } const q = ty * w + tx; if (sim.top[q] <= VOID && sim.rampDir[q] < 0) add(i, -1, 'edge'); for (const b of haz.get(q) ?? []) add(i, b, 'push'); }
    if (e.hold || e.slow) for (const c of [e.c, e.c - w, e.c + 1, e.c - 1]) for (const b of haz.get(c) ?? []) add(i, b, 'hold'); }
  // цепочки проводов: источник, к которому подходит бегун, и конечный прибор
  const src = (i: number, depth = 0): number[] => { if (depth > 6) return []; const o: number[] = []; for (let k = 0; k < sim.wf.length; k++) if (sim.wt[k] >> 1 === i) { const a = sim.wf[k]; if (ITEM[sim.parts[a].type].mode === 'logic') o.push(...src(a, depth + 1)); else o.push(a); } return o; };
  for (let i = 0; i < n; i++) if (sim.wired[i] && ITEM[sim.parts[i].type].mode !== 'logic') for (const a of src(i)) add(a, i, 'wire'); return r;
}
/** Канонический вид плана: без ID и декора, с учётом зеркала. */
export function canon(parts: readonly Part[], wires: readonly { from: number; to: number; port: number }[], w: number): string[] {
  const f = (m: boolean) => { const at = new Map<number, string>(); const l = parts.map(p => { const s = `${p.type}:${m ? w - 1 - p.x : p.x},${p.y},${m && p.dir & 1 ? 4 - p.dir : p.dir}`; at.set(p.id, s); return s; }); return [...l, ...wires.map(q => `${at.get(q.from)}>${at.get(q.to)}`)].sort(); }; const a = f(false), b = f(true); return a.join() < b.join() ? a : b;
}
export const similarity = (a: string[], b: string[]) => { const s = new Set(a); let n = 0; for (const x of b) if (s.has(x)) n++; return n / Math.max(1, a.length + b.length - n); };
