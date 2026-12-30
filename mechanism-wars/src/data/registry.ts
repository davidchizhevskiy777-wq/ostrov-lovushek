import itemsJson from '../../design/items.json';
import rulesJson from '../../design/rules.json';
import bpJson from '../../design/blueprints.json';
import type { Defense, Difficulty, Dir, ItemDef, Params, TabId, Wire } from './types';

export const ITEMS = itemsJson.items as unknown as ItemDef[];
export const TABS = itemsJson.tabs as [TabId, string][];
export const RULES = rulesJson;
export const DIFFS = rulesJson.difficulties as unknown as Difficulty[];
export const SIM_VERSION = 'mw-sim-1';
export const TPS = 60;
export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const ORD: Record<string, number> = Object.fromEntries(ITEMS.map((i, k) => [i.id, k]));
export const isWeapon = (t: string) => ITEM[t].tab === 'weapons';
export const isSolid = (t: string) => ITEM[t].layer === 'body';
/** Есть ли у детали выход и сколько входов она принимает. */
export const hasOutput = (t: string) => ITEM[t].mode === 'source' || ITEM[t].mode === 'logic';
export const inputs = (t: string): number => {
  const i = ITEM[t];
  if (t === 'and' || t === 'or') return 2;
  return i.mode === 'pulse' || i.mode === 'mode' || i.mode === 'logic' ? 1 : 0;
};
export const canPhase = (t: string) => ITEM[t].mode === 'pulse' && t !== 'tracker' || ['sweeper', 'pendulum', 'lift', 'timer'].includes(t);
export const cycleOf = (t: string, p: Params): number => t === 'timer' ? p.seconds ?? 3 : t === 'sweeper' ? 3.6 : t === 'pendulum' ? 3.2 : t === 'lift' ? 3.6 : ITEM[t].period ?? 0;
export function defaults(t: string): Params {
  const p: Params = {};
  if (canPhase(t)) p.phase = 0;
  if (t === 'timer') p.seconds = 3;
  if (t === 'delay') p.seconds = 0.5;
  if (t === 'proximity') p.radius = 2;
  if (t === 'counter') p.n = 2;
  if (t === 'toggle') p.initial = false;
  if (ITEM[t].aimMax) p.aim = [0, -3];
  return p;
}
const clampStep = (v: number, a: number, b: number, s: number) => Math.round(Math.min(b, Math.max(a, v)) / s) * s;
const round2 = (v: number) => Math.round(v * 100) / 100;
/** Приводит параметры к допустимым диапазонам; лишние поля отбрасывает. */
export function cleanParams(t: string, q: Params | undefined): Params {
  const p = defaults(t), s = q ?? {}, num = (v: unknown, d: number) => typeof v === 'number' && Number.isFinite(v) ? v : d;
  if (p.seconds !== undefined) p.seconds = round2(t === 'timer' ? clampStep(num(s.seconds, 3), 1, 6, .25) : clampStep(num(s.seconds, .5), .1, 3, .1));
  if (p.radius !== undefined) p.radius = clampStep(num(s.radius, 2), 1, 3, 1);
  if (p.n !== undefined) p.n = clampStep(num(s.n, 2), 2, 5, 1);
  if (p.initial !== undefined) p.initial = s.initial === true;
  if (p.phase !== undefined) { const c = cycleOf(t, p); p.phase = round2(((Math.round(num(s.phase, 0) * 20) / 20) % c + c) % c); }
  if (p.aim) {
    const i = ITEM[t], a = Array.isArray(s.aim) ? s.aim : p.aim;
    const ax = Math.round(num(a[0], 0)), ay = Math.round(num(a[1], -3)), d = Math.sqrt(ax * ax + ay * ay);
    p.aim = d >= i.aimMin! && d <= i.aimMax! + .001 ? [ax, ay] : [0, -3];
  }
  return p;
}
export const rot = (x: number, y: number, d: number): [number, number] => d === 0 ? [x, y] : d === 1 ? [-y, x] : d === 2 ? [-x, -y] : [y, -x];

export interface Blueprint { id: string; name: string; cost: number; note: string; def: Defense; own?: boolean }
const D4: Record<string, Dir> = { N: 0, E: 1, S: 2, W: 3 };
export const BLUEPRINTS: Blueprint[] = (bpJson.blueprints as any[]).map(b => ({
  id: b.id, name: b.name, cost: b.cost, note: b.note,
  def: {
    parts: b.parts.map((p: any, i: number) => ({ id: i + 1, type: p[0], x: p[1], y: p[2], dir: D4[p[3]], p: cleanParams(p[0], p[4]) })),
    wires: b.wires.map((w: any): Wire => ({ from: w[0], to: w[1], port: w[2] === 'B' ? 1 : 0 })),
  },
}));
export const costOf = (parts: { type: string }[]) => parts.reduce((s, p) => s + ITEM[p.type].cost, 0);

/** Проверка таблиц при старте: ссылки, диапазоны, уникальность. */
export function validateData(): string[] {
  const e: string[] = [];
  if (ITEMS.length !== 50) e.push(`деталей ${ITEMS.length}, нужно 50`);
  if (new Set(ITEMS.map(i => i.id)).size !== ITEMS.length) e.push('повтор ID детали');
  for (const i of ITEMS) {
    if (!(i.cost > 0) || !i.name || !i.effect || !i.pass) e.push(`неполная запись ${i.id}`);
    if (i.mode === 'pulse' && !(i.period! > 0)) e.push(`нет периода у ${i.id}`);
    if (i.mode === 'pulse' && i.id !== 'gate' && !(i.warn! >= RULES.minWarn)) e.push(`короткое предупреждение у ${i.id}`);
  }
  for (const b of BLUEPRINTS) {
    if (costOf(b.def.parts) !== b.cost) e.push(`цена схемы ${b.id}`);
    for (const w of b.def.wires) if (!b.def.parts[w.from - 1] || !b.def.parts[w.to - 1]) e.push(`провод схемы ${b.id}`);
  }
  return e;
}
