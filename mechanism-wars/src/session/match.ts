/** Правила дуэли без интерфейса: порядок половин, счёт, привычки игрока. Каждый переход срабатывает один раз. */
import { RULES } from '../data/registry';
import type { Defense, InputRun } from '../data/types';
import { noHabits, type Habits } from '../ai/builder';
import { getMap } from '../data/maps';
import { hashStr } from '../sim/math';
import { D, DS, H, HDR, Res, Sim, simHash, type SimEvent } from '../sim/sim';

export type Phase = 'build' | 'watch' | 'defres' | 'botbuild' | 'ready' | 'attack' | 'pair' | 'final';
/** Вклад прибора за забег. */
export interface Share { id: number; type: string; dmg: number; hits: number; push: number; falls: number }
export interface Combo { a: string; b: string; dmg: number; ai: number; bi: number }
export interface Mark { k: 'hit' | 'fall'; x: number; y: number; z: number; v: number; t: number }
export interface Half { finished: boolean; hp: number; ticks: number; best: number; bestTick: number; falls: number; runs: InputRun[]; shares: Share[]; combo: Combo | null; marks: Mark[] }
export interface Step { id: number; why: string }
export interface Pair { mine: Defense | null; mineProof: InputRun[]; bot: Half | null; theirs: Defense | null; theirProof: InputRun[]; theirTicks: number; theirHp: number; steps: Step[]; me: Half | null; winner: 0 | 1 | 2 | null; notes: { t: number; k: string; d: number }[] }
export interface Match { rules: string; id: number; map: string; diff: string; seed: number; round: number; phase: Phase; score: [number, number]; pairs: Pair[]; habits: Habits; draft: Defense; undo: Defense[]; redo: Defense[]; training: boolean }
export const PAIRS = RULES.match.pairs;
const pair = (): Pair => ({ mine: null, mineProof: [], bot: null, theirs: null, theirProof: [], theirTicks: 0, theirHp: 0, steps: [], me: null, winner: null, notes: [] });
export const newMatch = (map: string, diff: string, seed: number): Match => ({ rules: simHash(), id: seed, map, diff, seed: seed >>> 0, round: 0, phase: 'build', score: [0, 0], pairs: [pair()], habits: noHabits(), draft: { parts: [], wires: [] }, undo: [], redo: [], training: false });
export const isMirrored = (m: Match) => (hashStr(`${m.seed}:${m.round}`) & 1) === 1 && m.round > 0;
export const roundMap = (m: Match) => getMap(m.map, isMirrored(m));
export const seedFor = (m: Match, what: string) => hashStr(`${m.seed}:${m.round}:${what}`);
export const cur = (m: Match) => m.pairs[m.round];

/** 1 победа игрока, 2 соперника, 0 ничья. */
export function compare(me: Half, bot: Half): 0 | 1 | 2 {
  if (me.finished !== bot.finished) return me.finished ? 1 : 2; const by = (a: number, b: number): 0 | 1 | 2 => a === b ? 0 : a > b ? 1 : 2;
  if (me.finished) return by(me.hp, bot.hp) || by(bot.ticks, me.ticks);
  return by(Math.round(me.best * 1e6), Math.round(bot.best * 1e6)) || by(me.hp, bot.hp) || by(bot.bestTick, me.bestTick);
}
export function toWatch(m: Match, def: Defense, proof: InputRun[]): boolean { if (m.phase !== 'build') return false; const p = cur(m); p.mine = def; p.mineProof = proof; m.phase = 'watch'; return true; }
export function botDone(m: Match, h: Half, notes: Pair['notes']): boolean { const p = cur(m); if (m.phase !== 'watch' || p.bot) return false; p.bot = h; p.notes = notes; m.phase = 'defres'; return true; }
export function toBotBuild(m: Match): boolean { if (m.phase !== 'defres') return false; m.phase = 'botbuild'; return true; }
/** Проект соперника фиксируется сразу после готовности и больше не пересчитывается. */
export function setTheirs(m: Match, round: number, def: Defense, proof: { runs: InputRun[]; ticks: number; hp: number }, steps: Step[]): boolean { const p = m.pairs[round]; if (!p || p.theirs) return false; p.theirs = def; p.theirProof = proof.runs; p.theirTicks = proof.ticks; p.theirHp = proof.hp; p.steps = steps; return true; }
export function toReady(m: Match): boolean { if (m.phase !== 'botbuild' || !cur(m).theirs) return false; m.phase = 'ready'; return true; }
export function toAttack(m: Match): boolean { if (m.phase !== 'ready') return false; m.phase = 'attack'; return true; }
export function meDone(m: Match, h: Half): boolean { const p = cur(m); if (m.phase !== 'attack' || p.me || !p.bot) return false; p.me = h; p.winner = compare(h, p.bot); if (p.winner === 1) m.score[0]++; if (p.winner === 2) m.score[1]++; learn(m, h); m.phase = 'pair'; return true; }
export function nextPair(m: Match): boolean { if (m.phase !== 'pair') return false; if (m.round + 1 >= PAIRS) { m.phase = 'final'; return true; } m.round++; m.pairs.push(pair()); m.draft = { parts: [], wires: [] }; m.undo = []; m.redo = []; m.phase = 'build'; return true; }
export const verdict = (m: Match): 0 | 1 | 2 => m.score[0] === m.score[1] ? 0 : m.score[0] > m.score[1] ? 1 : 2;
export function bestCombo(m: Match): { c: Combo; mine: boolean; round: number } | null { let b: ReturnType<typeof bestCombo> = null; m.pairs.forEach((p, i) => { for (const [h, mine] of [[p.bot, true], [p.me, false]] as const) if (h?.combo && h.combo.dmg > 0 && (!b || h.combo.dmg > b.c.dmg)) b = { c: h.combo, mine, round: i }; }); return b; }

/** Запоминает маршруты игрока в незеркальных клетках: только завершённые забеги прошлых пар. */
function learn(m: Match, h: Half) {
  const map = roundMap(m), s = new Sim(map, cur(m).theirs!), S = s.S, w = s.w; let last = -1, waits = 0, side = 0, n = 0; for (const [k, x, y] of h.runs) for (let i = 0; i < k && !S[H.RESULT]; i++) { s.step(x / 100, y / 100); const c = s.cellAt(S[H.X], S[H.Y]); if (!x && !y) waits++; if (c >= 0 && c !== last && !S[H.FALL]) { last = c; const q = map.mirrored ? c - c % w + w - 1 - c % w : c; m.habits.visits[q] = (m.habits.visits[q] ?? 0) + 1; side += (q % w + .5) / w - .5; n++; } }
  m.habits.runs++; m.habits.waits += waits; if (n) m.habits.side = (m.habits.side * (m.habits.runs - 1) + side / n) / m.habits.runs; for (const q of h.shares) if (q.dmg) m.habits.hits[q.type] = (m.habits.hits[q.type] ?? 0) + q.dmg;
}

/** Собирает вклад приборов и связки из настоящих событий симуляции. */
export class RunLog {
  shares = new Map<number, Share>(); combo: Combo | null = null; marks: Mark[] = []; private pairs = new Map<string, Combo>(); private last: { d: number; t: number }[] = [];
  constructor(private sim: Sim) {}
  private get(i: number): Share { const p = this.sim.parts[i]; let s = this.shares.get(p.id); if (!s) this.shares.set(p.id, s = { id: p.id, type: p.type, dmg: 0, hits: 0, push: 0, falls: 0 }); return s; }
  private touch(d: number, t: number) { this.last = this.last.filter(q => q.d !== d && t - q.t < 150); this.last.push({ d, t }); }
  private credit(d: number, dmg: number, t: number) { for (let k = this.last.length - 1; k >= 0; k--) { const q = this.last[k]; if (q.d === d || t - q.t > 100) continue; const a = this.sim.parts[q.d], b = d >= 0 ? this.sim.parts[d] : null, key = `${a.id}>${b?.id ?? 0}`; let c = this.pairs.get(key); if (!c) this.pairs.set(key, c = { a: a.type, b: b?.type ?? 'fall', dmg: 0, ai: a.id, bi: b?.id ?? 0 }); c.dmg += dmg; if (!this.combo || c.dmg > this.combo.dmg) this.combo = c; return; } }
  event(e: SimEvent) {
    if (e.k === 'hit' && e.d >= 0) { const s = this.get(e.d); s.dmg += e.v; s.hits++; this.credit(e.d, e.v, e.t); this.touch(e.d, e.t); this.marks.push({ k: 'hit', x: e.x, y: e.y, z: e.z, v: e.v, t: e.t }); }
    else if (e.k === 'push' && e.d >= 0) { this.get(e.d).push += e.v; this.touch(e.d, e.t); } else if ((e.k === 'launch' || e.k === 'snare' || e.k === 'sticky' || e.k === 'gone' || e.k === 'open') && e.d >= 0) { if (e.k !== 'open' || this.near(e.d)) this.touch(e.d, e.t); }
    else if (e.k === 'fall') { const q = this.last[this.last.length - 1]; if (q && e.t - q.t < 110) { const s = this.get(q.d); s.falls++; s.dmg += e.v; } this.credit(-1, e.v, e.t); this.marks.push({ k: 'fall', x: e.x, y: e.y, z: 0, v: e.v, t: e.t }); }
  }
  private near(i: number) { const S = this.sim.S; return Math.abs(this.sim.cx[i] - S[H.X]) < .8 && Math.abs(this.sim.cy[i] - S[H.Y]) < .8; }
  half(runs: InputRun[]): Half { const S = this.sim.S; return { finished: S[H.RESULT] === Res.Finish, hp: S[H.HP], ticks: S[H.TICK], best: S[H.BEST], bestTick: S[H.BESTT], falls: S[H.FALLS], runs, shares: [...this.shares.values()].sort((a, b) => b.dmg - a.dmg || b.push - a.push), combo: this.combo, marks: this.marks }; }
}
/** Полный пересчёт забега по записи команд. */
export function replayHalf(map: Parameters<typeof getMap>[0], mirrored: boolean, def: Defense, runs: InputRun[]): Half { const s = new Sim(getMap(map, mirrored), def), l = new RunLog(s); s.ev = []; for (const [n, x, y] of runs) for (let k = 0; k < n && !s.S[H.RESULT]; k++) { s.step(x / 100, y / 100); for (const e of s.ev) l.event(e); s.ev.length = 0; } return l.half(runs); }
void D; void DS; void HDR;
