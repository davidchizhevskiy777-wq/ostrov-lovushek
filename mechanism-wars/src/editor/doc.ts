/** Черновик защиты: все правки атомарны, проверяются общими правилами и отменяются. */
import { ITEM, cleanParams, costOf, defaults, hasOutput, inputs, rot } from '../data/registry';
import type { Defense, Dir, MapDef, Params, Part, Wire } from '../data/types';
import { cloneDef, limitError, mirrorDef, placeError, rotateDef, validate, wireError, type Limits } from '../sim/rules';
const DEPTH = 80;
export class EditorDoc {
  def: Defense; undo: Defense[]; redo: Defense[]; rev = 0; onChange: (() => void) | null = null;
  constructor(readonly map: MapDef, public limits: Limits, def: Defense = { parts: [], wires: [] }, undo: Defense[] = [], redo: Defense[] = []) { this.def = def; this.undo = undo; this.redo = redo; }
  get cost() { return costOf(this.def.parts); }
  get left() { return this.limits.energy - this.cost; }
  part(id: number) { return this.def.parts.find(p => p.id === id); }
  at(x: number, y: number) { return this.def.parts.filter(p => p.x === x && p.y === y); }
  private nextId() { return this.def.parts.reduce((m, p) => Math.max(m, p.id), 0) + 1; }
  private commit(next: Defense) { this.undo.push(this.def); if (this.undo.length > DEPTH) this.undo.shift(); this.redo = []; this.def = next; this.rev++; this.onChange?.(); }
  /** Применяет правку целиком или возвращает причину отказа. */
  private tryDef(next: Defense, relax = false): string | null { const e = validate(this.map, next, relax ? { ...this.limits, energy: Math.max(this.limits.energy, this.cost) } : this.limits); if (e) return e; this.commit(next); return null; }
  canPlace(type: string, x: number, y: number, dir: Dir, p: Params = defaults(type)): string | null { return placeError(this.map, this.def.parts, { type, x, y, dir, p }) ?? limitError([...this.def.parts, { type }], this.limits); }
  place(type: string, x: number, y: number, dir: Dir, p: Params = defaults(type)): string | null { const e = this.canPlace(type, x, y, dir, p); if (e) return e; const n = cloneDef(this.def); n.parts.push({ id: this.nextId(), type, x, y, dir, p: cleanParams(type, p) }); return this.tryDef(n); }
  /** Удаляет детали; опоры на снятом мостике уходят вместе с ним. */
  remove(ids: Iterable<number>): number { const s = new Set(ids), n = cloneDef(this.def); for (const p of this.def.parts) if (s.has(p.id) && p.type === 'bridge') for (const q of this.at(p.x, p.y)) s.add(q.id); const k = n.parts.length; n.parts = n.parts.filter(p => !s.has(p.id)); n.wires = n.wires.filter(w => !s.has(w.from) && !s.has(w.to)); for (;;) { const bad = n.parts.find(p => placeError(this.map, n.parts.filter(q => q !== p), p)); if (!bad) break; n.parts = n.parts.filter(p => p !== bad); n.wires = n.wires.filter(w => w.from !== bad.id && w.to !== bad.id); } if (n.parts.length === k) return 0; const gone = k - n.parts.length; this.commit(n); return gone; }
  shift(ids: Iterable<number>, dx: number, dy: number, test = false): string | null { const s = new Set(ids), n = cloneDef(this.def); for (const p of n.parts) if (s.has(p.id)) { p.x += dx; p.y += dy; } if (test) return validate(this.map, n, { ...this.limits, energy: Infinity }); return this.tryDef(n, true); }
  rotate(ids: Iterable<number>): string | null { const s = new Set(ids), n = cloneDef(this.def), l = n.parts.filter(p => s.has(p.id)); if (!l.length) return null; if (l.length === 1) { l[0].dir = ((l[0].dir + 1) & 3) as Dir; if (l[0].type === 'bridge' && validate(this.map, n, { ...this.limits, energy: Infinity })) l[0].dir = ((l[0].dir + 1) & 3) as Dir; return this.tryDef(n, true); } const [cx, cy] = center(l); for (const p of l) { const [a, b] = rot(p.x - cx, p.y - cy, 1); p.x = cx + a; p.y = cy + b; p.dir = ((p.dir + 1) & 3) as Dir; } return this.tryDef(n, true); }
  mirror(ids: Iterable<number>): string | null { const s = new Set(ids), n = cloneDef(this.def), l = n.parts.filter(p => s.has(p.id)); if (!l.length) return null; const [cx] = center(l); for (const p of l) { p.x = 2 * cx - p.x; if (p.dir & 1) p.dir = (4 - p.dir) as Dir; if (p.p.aim) p.p.aim[0] = -p.p.aim[0] + 0; } return this.tryDef(n, true); }
  params(id: number, q: Params): string | null { const n = cloneDef(this.def), p = n.parts.find(p => p.id === id); if (!p) return 'Деталь не найдена'; p.p = cleanParams(p.type, { ...p.p, ...q }); if (JSON.stringify(p.p) === JSON.stringify(this.part(id)!.p)) return null; return this.tryDef(n, true); }
  wire(from: number, to: number, port: 0 | 1 | -1 = -1): string | null { const t = this.part(to); if (!t) return 'Провод никуда не ведёт'; const free = port >= 0 ? port as 0 | 1 : ([0, 1] as const).find(k => k < inputs(t.type) && !this.def.wires.some(w => w.to === to && w.port === k)) ?? 0; const w: Wire = { from, to, port: free }, e = wireError(this.def.parts, this.def.wires, w); if (e) return e; const n = cloneDef(this.def); n.wires.push(w); this.commit(n); return null; }
  unwire(w: Wire) { const n = cloneDef(this.def); n.wires = n.wires.filter(q => !(q.from === w.from && q.to === w.to && q.port === w.port)); if (n.wires.length !== this.def.wires.length) this.commit(n); }
  unwireAll(id: number) { const n = cloneDef(this.def); n.wires = n.wires.filter(q => q.from !== id && q.to !== id); if (n.wires.length !== this.def.wires.length) this.commit(n); }
  clear() { if (this.def.parts.length) this.commit({ parts: [], wires: [] }); }
  /** Ставит схему целиком: либо все детали и провода, либо ничего. */
  scheme(def: Defense, x: number, y: number, k: number, test = false): string | null { const r = rotateDef(def, k), base = this.nextId(), map = new Map<number, number>(), n = cloneDef(this.def); r.parts.forEach((p, i) => { map.set(p.id, base + i); n.parts.push({ ...p, id: base + i, x: p.x + x, y: p.y + y }); }); for (const w of r.wires) n.wires.push({ from: map.get(w.from)!, to: map.get(w.to)!, port: w.port }); if (test) return limitError(n.parts, this.limits) ?? validate(this.map, n, this.limits); return this.tryDef(n); }
  /** Группа с внутренними проводами в координатах от своей середины. */
  extract(ids: Iterable<number>): Defense { const s = new Set(ids), d = cloneDef(this.def), l = d.parts.filter(p => s.has(p.id)); if (!l.length) return { parts: [], wires: [] }; const [cx, cy] = center(l); return { parts: l.map(p => ({ ...p, x: p.x - cx, y: p.y - cy })), wires: d.wires.filter(w => s.has(w.from) && s.has(w.to)) }; }
  back(): boolean { const d = this.undo.pop(); if (!d) return false; this.redo.push(this.def); this.def = d; this.rev++; this.onChange?.(); return true; }
  forth(): boolean { const d = this.redo.pop(); if (!d) return false; this.undo.push(this.def); this.def = d; this.rev++; this.onChange?.(); return true; }
}
export const center = (l: readonly Part[]): [number, number] => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of l) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y); } return [Math.round((a + b) / 2), Math.round((c + d) / 2)]; };
void ITEM; void hasOutput; void mirrorDef;
