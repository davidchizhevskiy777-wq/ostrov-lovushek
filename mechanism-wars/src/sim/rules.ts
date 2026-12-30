/** Правила размещения и проводки. Общие для редактора, компьютера и импорта. */
import { ITEM, RULES, cleanParams, costOf, hasOutput, inputs, isSolid, isWeapon, rot } from '../data/registry';
import { DX, DY, type Defense, type MapDef, type Part, type Wire } from '../data/types';
import { VOID, terrain } from './terrain';

const SOFT_FLOORS = ['belt', 'ice', 'gel', 'foam', 'tar'];
export interface Limits { energy: number; devices: number; solids: number; weapons: number }
export const limitsFor = (round: number): Limits => ({ energy: RULES.match.energy[Math.min(round, 2)], devices: RULES.match.maxDevices, solids: RULES.match.maxSolids, weapons: RULES.match.maxWeapons });
export const FREE: Limits = { energy: Infinity, devices: 80, solids: 60, weapons: 30 };

/** Почему деталь нельзя поставить в клетку (null, если можно). parts без самой детали. */
export function placeError(map: MapDef, parts: readonly Part[], p: Pick<Part, 'type' | 'x' | 'y' | 'dir' | 'p'>): string | null {
  const t = terrain(map), d = ITEM[p.type]; if (!d) return 'Неизвестная деталь';
  if (p.x < 0 || p.y < 0 || p.x >= t.w || p.y >= t.h) return 'За краем острова';
  const c = p.y * t.w + p.x, lvl = t.level[c]; if (t.zone[c]) return 'Клетки у старта и замка свободны всегда'; if (c === t.castle) return 'Здесь стоит замок';
  if (t.surf[c] === 3) return 'Здесь растёт дерево';
  const here = parts.filter(q => q.x === p.x && q.y === p.y);
  if (d.layer === 'span') {
    if (lvl > VOID) return 'Мостик кладут над разрывом'; if (here.length) return 'Место занято';
    const a = c + DX[p.dir] + DY[p.dir] * t.w, b = c - DX[p.dir] - DY[p.dir] * t.w, ok = (q: number) => q >= 0 && q < t.w * t.h && t.level[q] > VOID && t.ramp[q] < 0 && t.surf[q] !== 3;
    if ((p.dir & 1) && (p.x === 0 || p.x === t.w - 1)) return 'Нужны две опоры по сторонам';
    return ok(a) && ok(b) && t.level[a] === t.level[b] ? null : 'Нужны две опоры на одной высоте'; }
  const span = here.find(q => q.type === 'bridge');
  if (lvl <= VOID && !span) return 'Нет опоры под деталью'; if (t.ramp[c] >= 0) return 'На склоне деталь не удержится';
  if (span && (p.type === 'hatch' || p.type === 'crumble' || p.type === 'lift' || p.type === 'ramp')) return 'На мостик это не поставить';
  for (const q of here) {
    const e = ITEM[q.type]; if (e.layer === 'span') continue; if (e.layer === d.layer) return `Клетка занята: ${e.name.toLowerCase()}`; if (e.layer === 'logic' || d.layer === 'logic') continue;
    const [a, b] = d.layer === 'body' ? [p.type, q.type] : e.layer === 'body' ? [q.type, p.type] : ['', ''];
    if (a) { if (a !== 'crate' && a !== 'hay') return 'Под корпусом нужен ровный грунт'; if (ITEM[b].layer === 'floor' && !SOFT_FLOORS.includes(b)) return 'Груз здесь не поставить'; }
    else { const fl = d.layer === 'floor' ? p.type : q.type; if (!SOFT_FLOORS.includes(fl)) return 'Датчик не держится на этой детали'; }
  }
  if (d.aimMax) { const [ax, ay] = rot(p.p.aim?.[0] ?? 0, p.p.aim?.[1] ?? -3, p.dir), x = p.x + ax, y = p.y + ay; if (x < 0 || y < 0 || x >= t.w || y >= t.h) return 'Прицел за краем острова'; if (t.startZone[y * t.w + x]) return 'Старт под защитой: смени прицел'; }
  return null;
}
export function limitError(parts: readonly { type: string }[], l: Limits): string | null {
  const c = costOf(parts as { type: string }[]); if (c > l.energy) return `Не хватает энергии: нужно ${c}, есть ${l.energy}`;
  if (parts.length > l.devices) return `Не больше ${l.devices} деталей`; if (parts.filter(p => isSolid(p.type)).length > l.solids) return `Не больше ${l.solids} корпусов`;
  if (parts.filter(p => isWeapon(p.type)).length > l.weapons) return `Не больше ${l.weapons} орудий`; return null;
}
/** Проверка одного нового провода. */
export function wireError(parts: readonly Part[], wires: readonly Wire[], w: Wire): string | null {
  const a = parts.find(p => p.id === w.from), b = parts.find(p => p.id === w.to); if (!a || !b) return 'Провод никуда не ведёт'; if (a === b) return 'Нельзя замкнуть деталь на себя';
  if (!hasOutput(a.type)) return `«${ITEM[a.type].name}» не подаёт сигнал`; if (inputs(b.type) <= w.port) return `«${ITEM[b.type].name}» не принимает сигнал`;
  if (wires.some(q => q.to === w.to && q.port === w.port)) return 'Этот вход уже занят'; if (wires.filter(q => q.from === w.from).length >= RULES.wiresPerOutput) return 'С одного выхода до четырёх проводов';
  // цикл только из И/ИЛИ не имеет памяти
  const plain = (id: number) => { const t = parts.find(p => p.id === id)?.type; return t === 'and' || t === 'or'; };
  if (plain(w.from) && plain(w.to)) { const seen = new Set<number>(), st = [w.to]; while (st.length) { const c = st.pop()!; if (c === w.from) return 'Замкнутый круг: добавь задержку или тумблер'; if (seen.has(c)) continue; seen.add(c); for (const q of wires) if (q.from === c && plain(q.to)) st.push(q.to); } }
  return null;
}
/** Полная проверка защиты. */
export function validate(map: MapDef, def: Defense, l: Limits): string | null {
  const le = limitError(def.parts, l); if (le) return le; const done: Part[] = []; if (new Set(def.parts.map(p => p.id)).size !== def.parts.length) return 'Повтор номера детали';
  for (const p of [...def.parts].sort((a, b) => +(b.type === 'bridge') - +(a.type === 'bridge'))) { const e = placeError(map, done, p); if (e) return `${ITEM[p.type]?.name ?? p.type}: ${e}`; done.push(p); }
  const ws: Wire[] = []; for (const w of def.wires) { const e = wireError(def.parts, ws, w); if (e) return e; ws.push(w); } return null;
}
/** Чтение защиты или схемы из чужого JSON: только известные поля. */
export function parseDefense(raw: unknown): Defense | null {
  const r = raw as { parts?: unknown; wires?: unknown }; if (!r || !Array.isArray(r.parts) || r.parts.length > 200) return null; const parts: Part[] = [], int = (v: unknown) => Number.isInteger(v) ? v as number : NaN;
  for (const q of r.parts as Record<string, unknown>[]) { if (!q || typeof q.type !== 'string' || !Object.hasOwn(ITEM, q.type)) return null; const id = int(q.id), x = int(q.x), y = int(q.y), dir = int(q.dir); if (!(id > 0) || parts.some(p => p.id === id) || Math.abs(x) > 60 || Math.abs(y) > 60 || x !== x || y !== y || !(dir >= 0 && dir < 4)) return null; parts.push({ id, type: q.type, x, y, dir: dir as Part['dir'], p: cleanParams(q.type, q.p as Part['p']) }); }
  const wires: Wire[] = []; for (const q of (Array.isArray(r.wires) ? r.wires : []) as Record<string, unknown>[]) { const w = { from: int(q?.from), to: int(q?.to), port: (q?.port === 1 ? 1 : 0) as 0 | 1 }; if (wireError(parts, wires, w)) return null; wires.push(w); } return { parts, wires };
}
export const cloneDef = (d: Defense): Defense => ({ parts: d.parts.map(p => ({ ...p, p: { ...p.p, ...(p.p.aim ? { aim: [...p.p.aim] as [number, number] } : {}) } })), wires: d.wires.map(w => ({ ...w })) });
/** Поворот набора деталей вокруг начала координат на k четвертей. */
export function rotateDef(d: Defense, k: number): Defense { const r = cloneDef(d); for (const p of r.parts) { [p.x, p.y] = rot(p.x, p.y, k & 3); p.dir = ((p.dir + k) & 3) as Part['dir']; } for (const p of r.parts) { p.x += 0; p.y += 0; } return r; }
export function mirrorDef(d: Defense): Defense { const r = cloneDef(d); for (const p of r.parts) { p.x = -p.x + 0; if (p.dir & 1) p.dir = (4 - p.dir) as Part['dir']; if (p.p.aim) p.p.aim[0] = -p.p.aim[0] + 0; } return r; }
