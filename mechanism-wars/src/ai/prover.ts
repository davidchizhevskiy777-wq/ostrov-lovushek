/** Доказательство проходимости: поиск реальных команд, повтор с нуля и проверка запаса на ошибку. */
import { RULES } from '../data/registry';
import type { Defense, InputRun, MapDef, Replay } from '../data/types';
import { DS, D, H, HDR, Res, Sim, simHash } from '../sim/sim';
import { Nav } from './nav';
import { Beam, packRuns, planOf, play } from './search';

export interface ProveOpt { minHp: number; noFall: boolean; reserve: number; margin: number; widths: number[]; hazard?: number }
export interface Proof { ok: boolean; runs: InputRun[]; ticks: number; hp: number; falls: number; sums: number[]; explored: number; why: string; at?: [number, number]; robust: number }
const LIMIT = RULES.match.runSeconds * 60;
export const PLAYER_PROOF: ProveOpt = { minHp: 1, noFall: false, reserve: 0, margin: 0, widths: [16, 48, 140] };

export function* prove(map: MapDef, def: Defense, o: ProveOpt): Generator<number, Proof> {
  const sim = new Sim(map, def), fail = (why: string, explored = 0, at?: [number, number]): Proof => ({ ok: false, runs: [], ticks: 0, hp: 0, falls: 0, sums: [], explored, why, at, robust: 0 });
  let nav = new Nav(sim, { hazard: o.hazard ?? 1 }); if (!nav.ok && !def.parts.some(p => ['crate', 'spring', 'catapult', 'lift', 'steam'].includes(p.type))) return fail('Проход к замку полностью закрыт', 0, blockAt(sim));
  const beam = new Beam(sim); let why = 'Путь пока не найден', at: [number, number] | undefined;
  for (let k = 0; k < o.widths.length; k++) {
    if (k) nav = new Nav(sim, { hazard: k === 1 ? .5 : .15, use: k === 1 ? 1 : .4 }); sim.restart();
    const r = yield* beam.run(sim.init, nav, { width: o.widths[k], macro: k === 2 ? 9 : 12, depth: 260, hpw: .14, minHp: o.minHp, noFall: o.noFall, stall: k === 0 ? 34 : 60, endTick: LIMIT - o.reserve, cap: k === 2 ? 5 : undefined });
    if (r.best && !r.done) at = [r.best.s[H.X], r.best.s[H.Y]]; const runs = r.done ? planOf(r.best, k === 2 ? 9 : 12) : []; beam.release(r.best); if (!r.done) { why = r.dead ? 'Все найденные пути ведут под удар' : 'Путь пока не найден'; continue; }
    const p = certify(sim, runs, beam.ticks); if (!p.ok) { why = p.why; continue; }
    if (o.margin > 0) { const q = yield* robust(sim, beam, nav, p, o); if (!q.ok) { why = 'Нужен слишком точный расчёт времени'; at = q.at; continue; } p.robust = q.n; }
    return p;
  }
  return fail(why, beam.ticks, at);
}
/** Повтор с нулевого тика и независимая запись контрольных сумм. */
export function certify(sim: Sim, runs: InputRun[], explored = 0): Proof {
  const a: number[] = [], b: number[] = []; play(sim, runs, a); const S = sim.S, r = S[H.RESULT], ticks = S[H.TICK], hp = S[H.HP], falls = S[H.FALLS]; play(sim, runs, b);
  const same = a.length === b.length && a.every((v, i) => v === b[i]); return { ok: same && r === Res.Finish, runs: trim(runs, ticks), ticks, hp, falls, sums: a, explored, why: same ? r === Res.Finish ? '' : 'Повтор не дошёл до цели' : 'Повтор разошёлся с записью', robust: 0 };
}
function trim(runs: InputRun[], ticks: number): InputRun[] { const o: InputRun[] = []; let t = 0; for (const [n, x, y] of runs) { if (t >= ticks && o.length) break; o.push([n, x, y]); if (x || y || t) t += n; } return packRuns(o); }
/** Сдвигаем ключевые команды раньше и позже и проверяем, что курс восстанавливается. */
function* robust(sim: Sim, beam: Beam, nav: Nav, p: Proof, o: ProveOpt): Generator<number, { ok: boolean; n: number; at?: [number, number] }> {
  const m = o.margin, S = sim.S, snaps: Float64Array[] = [], cmd: [number, number][] = []; sim.restart(); let t = 0; const keys: { t: number; w: number }[] = [];
  for (const [n, x, y] of p.runs) { if (t > 6) keys.push({ t, w: 0 }); for (let k = 0; k < n && !S[H.RESULT]; k++) { if (t % 3 === 0) snaps.push(S.slice()); cmd.push([x, y]); sim.step(x / 100, y / 100); t++; } }
  const total = t; for (const k of keys) { for (let q = k.t; q < Math.min(total, k.t + 54); q += 9) { const s = snaps[Math.min(snaps.length - 1, (q / 3) | 0)], c = sim.cellAt(s[H.X], s[H.Y]); if (c >= 0) for (const i of sim.threat[c]) k.w += s[HDR + i * DS + D.ON] || sim.warn[i] ? 1 : .3; } if (!cmd[k.t - 1][0] && !cmd[k.t - 1][1]) k.w += 4; }
  const pick = keys.filter(k => k.w > 0).sort((a, b) => b.w - a.w || a.t - b.t).slice(0, 4); let n = 0;
  for (const k of pick) for (const early of [true, false]) {
    const b = early ? Math.max(0, k.t - m) : k.t, s0 = (b / 3) | 0; S.set(snaps[s0]); for (let q = s0 * 3; q < b; q++) sim.step(cmd[q][0] / 100, cmd[q][1] / 100); const a = cmd[early ? k.t : k.t - 1]; for (let q = 0; q < m && !S[H.RESULT]; q++) sim.step(a[0] / 100, a[1] / 100);
    if (S[H.RESULT] === Res.Finish) { n++; continue; } const at: [number, number] = [S[H.X], S[H.Y]]; if (S[H.RESULT] || S[H.HP] < o.minHp || o.noFall && S[H.FALLS]) return { ok: false, n, at };
    const goal = nav.togo(snaps[Math.min(snaps.length - 1, ((k.t + 60) / 3) | 0)][H.X], snaps[Math.min(snaps.length - 1, ((k.t + 60) / 3) | 0)][H.Y]); const r = yield* beam.run(S.slice(), nav, { width: 10, macro: 12, depth: 26, hpw: .14, minHp: o.minHp, noFall: o.noFall, goalTogo: goal + .35, relative: true }); const ok = r.done; beam.release(r.best); if (!ok) return { ok: false, n, at }; n++;
  }
  return { ok: true, n };
}
/** Ближайшая к замку преграда на прямом пути. */
function blockAt(sim: Sim): [number, number] { let b = sim.t.start, bd = Infinity; const seen = new Set([sim.t.start]), q = [sim.t.start]; const nav = new Nav(sim); while (q.length) { const c = q.pop()!; if (sim.t.dist[c] < bd) { bd = sim.t.dist[c]; b = c; } for (let k = 0; k < 8; k++) { const e = nav.adj[c * 8 + k]; if (e >= 0 && !seen.has(e)) { seen.add(e); q.push(e); } } } return [b % sim.w + .5, ((b / sim.w) | 0) + .5]; }
export function drain<T>(g: Generator<unknown, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
export const toReplay = (map: MapDef, def: Defense, p: Proof): Replay => ({ v: simHash(), map: map.id, mirrored: !!map.mirrored, defense: def, runs: p.runs, sums: p.sums, ticks: p.ticks, result: Res.Finish, hp: p.hp, best: 1, falls: p.falls });
/** Независимая сверка сохранённого повтора. */
export function checkReplay(map: MapDef, r: Replay): string | null { if (r.v !== simHash()) return 'Повтор записан другой версией правил'; const s = new Sim(map, r.defense), a: number[] = []; play(s, r.runs, a); if (a.length !== r.sums.length || a.some((v, i) => v !== r.sums[i])) return 'Контрольные суммы не совпали'; return s.S[H.RESULT] === r.result && s.S[H.TICK] === r.ticks && s.S[H.HP] === r.hp ? null : 'Итог повтора отличается'; }
