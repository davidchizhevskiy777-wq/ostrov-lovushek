/** Локальное сохранение с версией и проверкой. Если хранилище закрыто, данные живут до закрытия страницы. */
import { DIFFS } from '../data/registry';
import { MAP } from '../data/maps';
import type { Defense } from '../data/types';
import { cloneDef, parseDefense } from '../sim/rules';
import { simHash } from '../sim/sim';
import type { QualitySet } from '../view/stage';
import type { Match } from './match';
export interface Settings { sound: number; music: number; look: number; stick: number; stickFixed: boolean; left: boolean; calm: boolean; quality: QualitySet; tips: boolean; diag: boolean }
export interface OwnScheme { id: string; name: string; def: Defense }
export interface Shop { map: string; def: Defense; budget: boolean }
export interface Save { v: 1; settings: Settings; map: string; diff: string; match: Match | null; schemes: OwnScheme[]; shop: Shop }
export const KEY = 'mechanism-wars.save';
export const fresh = (): Save => ({ v: 1, settings: { sound: .8, music: .25, look: 1, stick: 1, stickFixed: false, left: false, calm: false, quality: 'auto', tips: true, diag: false }, map: 'cloud', diff: 'normal', match: null, schemes: [], shop: { map: 'cloud', def: { parts: [], wires: [] }, budget: false } });
const num = (v: unknown, d: number, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, bool = (v: unknown, d: boolean) => typeof v === 'boolean' ? v : d;
const PH = ['build', 'watch', 'defres', 'botbuild', 'ready', 'attack', 'pair', 'final'];
function readMatch(r: any): Match | null { // матч другой версии правил продолжать нельзя: повторы разойдутся
  if (!r || r.rules !== simHash() || !Object.hasOwn(MAP, r.map) || !DIFFS.some(d => d.id === r.diff) || !PH.includes(r.phase) || !Number.isInteger(r.round) || !Array.isArray(r.pairs) || r.pairs.length !== r.round + 1 || !Array.isArray(r.score)) return null;
  const draft = parseDefense(r.draft); if (!draft) return null; r.draft = draft; for (const k of ['undo', 'redo']) r[k] = Array.isArray(r[k]) ? r[k].map(parseDefense).filter(Boolean) : []; for (const p of r.pairs) { if (p.mine && !(p.mine = parseDefense(p.mine))) return null; if (p.theirs && !(p.theirs = parseDefense(p.theirs))) return null; } if (r.phase === 'attack') r.phase = 'ready'; r.training = false; return r as Match; }
export function readSave(raw: string | null): Save {
  const s = fresh(); if (!raw) return s; let r: any; try { r = JSON.parse(raw); } catch { return s; } if (!r || r.v !== 1) return s; const q = r.settings ?? {}, d = s.settings;
  s.settings = { sound: num(q.sound, d.sound, 0, 1), music: num(q.music, d.music, 0, 1), look: num(q.look, d.look, .4, 2), stick: num(q.stick, d.stick, .8, 1.4), stickFixed: bool(q.stickFixed, false), left: bool(q.left, false), calm: bool(q.calm, false), quality: ['auto', 'low', 'mid', 'high'].includes(q.quality) ? q.quality : 'auto', tips: bool(q.tips, true), diag: bool(q.diag, false) };
  if (Object.hasOwn(MAP, r.map)) s.map = r.map; if (DIFFS.some(x => x.id === r.diff)) s.diff = r.diff; try { s.match = readMatch(r.match); } catch { s.match = null; }
  if (Array.isArray(r.schemes)) for (const x of r.schemes.slice(0, 60)) { const def = parseDefense(x?.def); if (def && def.parts.length) s.schemes.push({ id: String(x.id).slice(0, 40), name: cleanName(x.name), def }); }
  const sd = parseDefense(r.shop?.def); if (sd && Object.hasOwn(MAP, r.shop.map)) s.shop = { map: r.shop.map, def: sd, budget: bool(r.shop.budget, false) }; return s;
}
export const cleanName = (n: unknown) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : '') || 'Моя схема';
export class Store {
  data: Save; memory = false; private timer = 0;
  constructor() { let raw: string | null = null; try { raw = localStorage.getItem(KEY); localStorage.setItem(KEY + '.t', '1'); localStorage.removeItem(KEY + '.t'); } catch { this.memory = true; } this.data = readSave(raw); }
  /** Запись откладывается на мгновение, чтобы не дёргать хранилище при каждом касании. */
  touch(now = false) { clearTimeout(this.timer); if (now) this.flush(); else this.timer = setTimeout(() => this.flush(), 250) as unknown as number; }
  flush() { clearTimeout(this.timer); if (this.memory) return; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { try { const d = { ...this.data, match: this.data.match ? { ...this.data.match, undo: [], redo: [] } : null }; localStorage.setItem(KEY, JSON.stringify(d)); } catch { this.memory = true; } } }
}
/** Схемы в файле обмена. */
export const exportSchemes = (l: OwnScheme[]) => JSON.stringify({ game: 'mechanism-wars', kind: 'schemes', v: 1, schemes: l.map(s => ({ name: s.name, def: cloneDef(s.def) })) }, null, 1);
export function importSchemes(text: string): OwnScheme[] | string { if (text.length > 400000) return 'Файл слишком большой'; let r: any; try { r = JSON.parse(text); } catch { return 'Это не похоже на файл схем'; } if (r?.game !== 'mechanism-wars' || r.kind !== 'schemes' || !Array.isArray(r.schemes)) return 'Это не файл схем этой игры'; const o: OwnScheme[] = []; for (const x of r.schemes.slice(0, 60)) { const def = parseDefense(x?.def); if (!def || !def.parts.length || def.parts.length > 36) return 'В файле есть повреждённая схема'; o.push({ id: `own${Date.now().toString(36)}${o.length}`, name: cleanName(x.name), def }); } return o.length ? o : 'В файле нет схем'; }
