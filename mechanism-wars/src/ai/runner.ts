/** Бот-бегун. Видит мир с задержкой реакции, строит прогноз тем же симулятором и выдаёт обычные команды движения. */
import { ITEM } from '../data/registry';
import type { Defense, Difficulty, InputRun, MapDef } from '../data/types';
import { D, DS, H, HDR, Sim } from '../sim/sim';
import { Rng } from '../sim/math';
import { Nav } from './nav';
import { Beam, packRuns, type Node } from './search';

export interface Note { t: number; k: 'wait' | 'detour' | 'dash' | 'use' | 'retreat' | 'fall' | 'learn'; d: number }
export interface BotChunk { runs: InputRun[]; notes: Note[] }
export interface BotResult { runs: InputRun[]; notes: Note[]; ticks: number; hp: number; falls: number; result: number; best: number; bestTick: number; explored: number; ms: number }
const NOISE: Record<string, number> = { calm: .16, normal: .09, hard: .045, expert: .015 };
const FORESEE: Record<string, number> = { calm: .15, normal: .5, hard: .82, expert: 1 };
/** Ошибка глазомера: насколько тиков бот неточно помнит начало следующего цикла. */
const MISJUDGE: Record<string, number> = { calm: 24, normal: 13, hard: 6, expert: 1 };
/** Доля приборов, которые бот не замечает, пока они не сработают рядом. */
const MISS: Record<string, number> = { calm: .5, normal: .3, hard: .1, expert: 0 };
/** Наклон стика и пауза, чтобы осмотреться перед новой опасностью. Скорость самого персонажа одинакова. */
const TILT: Record<string, number> = { calm: .74, normal: .88, hard: 1, expert: 1 }, LOOK: Record<string, number> = { calm: 48, normal: 20, hard: 0, expert: 0 };
const MACRO = 12;

export function* botRun(map: MapDef, def: Defense, diff: Difficulty, seed: number): Generator<BotChunk, BotResult> {
  const t0 = now(), real = new Sim(map, def), model = new Sim(map, def), rng = new Rng(seed ^ 0x51ed), S = real.S, M = model.S, w = real.w, cells = w * real.h;
  const R = Math.ceil(diff.reactionMs * .06), depth = Math.max(4, Math.round(diff.forecast * 60 / MACRO)), noise = NOISE[diff.id] ?? .05;
  // какие датчики бот заранее связывает с последствиями
  const blind = new Uint8Array(real.n), learn = new Int32Array(real.n).fill(-1); for (const i of real.sources) if (rng.next() > (FORESEE[diff.id] ?? .8)) blind[i] = 1; model.blind = blind;
  const mute = new Uint8Array(real.n), spot = new Int32Array(real.n).fill(-1), looked = new Uint8Array(real.n); for (let i = 0; i < real.n; i++) if (ITEM[real.parts[i].type].tab !== 'signals' && rng.next() < (MISS[diff.id] ?? 0)) mute[i] = 1; model.mute = mute; const tilt = TILT[diff.id] ?? 1, look = LOOK[diff.id] ?? 0;
  const err = new Float64Array(real.n), wrap = new Float64Array(real.n), EM = MISJUDGE[diff.id] ?? 6; for (let i = 0; i < real.n; i++) if (real.per[i] > 0 && !real.wired[i] && real.parts[i].type !== 'tracker') err[i] = Math.round((rng.next() + rng.next() - 1) * EM);
  const extra = new Float64Array(cells); for (let c = 0; c < cells; c++) extra[c] = rng.next() * .09; const side = rng.range(-.02, .02); for (let c = 0; c < cells; c++) extra[c] += side * (c % w - w / 2);
  const navOpt = { hazard: diff.id === 'calm' ? 1.7 : diff.id === 'normal' ? 1.2 : diff.id === 'hard' ? 1 : .85, extra, use: diff.id === 'calm' ? .3 : diff.id === 'normal' ? .6 : 1 };
  let nav = new Nav(real, navOpt); const beam = new Beam(model), ring: Float64Array[] = [], cmds: [number, number][] = [], all: InputRun[] = [], notes: Note[] = [];
  let last: [number, number] = [0, 0], bestTogo = Infinity, since = 0, patience = 0, wob = 0, falls = 0, navAt = 0, prevCell = -1, stuckAt = 0, reach = Infinity, waitedOn = -1; const outs = new Uint8Array(real.n);
  const keep = () => { ring.push(S.slice()); if (ring.length > R + 1) ring.shift(); }; keep();
  const act = (ax: number, ay: number): void => { real.step(ax / 100, ay / 100); cmds.push([ax, ay]); keep(); for (const i of real.sources) { const o = S[HDR + i * DS + D.OUT]; if (o && !outs[i] && blind[i] && learn[i] < 0) learn[i] = S[H.TICK] + R; outs[i] = o; } for (let i = 0; i < real.n; i++) if (mute[i] && spot[i] < 0 && (S[HDR + i * DS + D.HIT] || (S[HDR + i * DS + D.ON] && real.warn[i] || S[HDR + i * DS + D.T] > 0) && Math.abs(real.cx[i] - S[H.X]) + Math.abs(real.cy[i] - S[H.Y]) < 2.6)) spot[i] = S[H.TICK] + R; };
  while (!S[H.RESULT]) {
    const chunk: BotChunk = { runs: [], notes: [] }, tick = S[H.TICK], note = (k: Note['k'], d = -1) => { const l = notes[notes.length - 1]; if (l && l.k === k && l.d === d && tick - l.t < 90) return; const n = { t: tick, k, d }; notes.push(n); chunk.notes.push(n); };
    for (const i of real.sources) if (blind[i] && learn[i] >= 0 && tick >= learn[i]) { blind[i] = 0; note('learn', i); }
    for (let i = 0; i < real.n; i++) if (mute[i] && spot[i] >= 0 && tick >= spot[i]) mute[i] = 0;
    if (S[H.FALLS] > falls) { falls = S[H.FALLS]; note('fall'); const c = prevCell; if (c >= 0) for (const q of [c, c + 1, c - 1, c + w, c - w]) if (q >= 0 && q < cells) extra[q] += .8; navAt = -1; bestTogo = Infinity; since = 0; }
    if (navAt < 0 || tick - navAt > 90) { nav = new Nav(real, navOpt); navAt = tick; }
    // убеждение о мире: снимок с задержкой, доведённый собственными командами
    const old = ring[0], lag = ring.length - 1; M.set(old); for (let k = cmds.length - lag; k < cmds.length; k++) if (k >= 0) model.step(cmds[k][0] / 100, cmds[k][1] / 100);
    if (M[H.RESULT]) M.set(S); else { // собственное положение бот чувствует сразу
      for (const h of [H.X, H.Y, H.Z, H.VX, H.VY, H.EX, H.EY, H.VZ, H.GND, H.BAL, H.HP, H.INV, H.FALL, H.STUN, H.SNARE, H.TAR, H.SNOW, H.SKID, H.CELL, H.DWELL, H.SAFEN, H.FALLS, H.GZ]) M[h] = S[h]; for (let k = 0; k < 8; k++) M[H.SAFE + k] = S[H.SAFE + k]; }
    // глазомер уточняется с каждым увиденным рядом циклом
    for (let i = 0; i < real.n; i++) if (err[i]) { const o = HDR + i * DS + D.C, c = S[o]; if (c < wrap[i] && Math.abs(real.cx[i] - S[H.X]) + Math.abs(real.cy[i] - S[H.Y]) < 6) err[i] = Math.trunc(err[i] * .6); wrap[i] = c; if (err[i] && c >= real.warn[i] + real.act[i]) { const P = real.per[i]; M[o] = Math.max(real.warn[i] + real.act[i], Math.min(P - 1, M[o] + err[i])); } }
    if (S[H.FALL] > 0 || S[H.BAL]) { for (let k = 0; k < 6 && !S[H.RESULT]; k++) act(0, 0); chunk.runs.push([6, 0, 0]); all.push([6, 0, 0]); yield chunk; continue; }
    const here = nav.togo(S[H.X], S[H.Y]); if (here < reach - .3 || navAt === tick && here > reach + 2) { reach = here; stuckAt = tick; }
    // чем дольше ожидание и меньше времени, тем охотнее бот меняет здоровье на проход, и тем дальше он думает
    const stuck = tick - stuckAt, left = 2100 - tick - here * 60, dare = Math.max(.06, Math.min(1, 1 - (stuck - 150) / 420, .1 + left / 700)), think = stuck > 600 ? 4 : stuck > 240 ? 2 : 1;
    const g = beam.run(M.slice(), nav, { width: diff.beam * think, macro: MACRO, depth: think > 1 ? Math.max(depth, 12) : depth, hpw: .15 * dare, relative: diff.beam < 8, lead: last, cap: diff.beam < 6 ? 2 : 3 }); let r = g.next(); while (!r.done) { yield { runs: [], notes: [] }; r = g.next(); }
    const seq: Node[] = []; for (let q = r.value.best; q && q.parent; q = q.parent) seq.push(q); seq.reverse(); let ax = 0, ay = 0, n = MACRO; if (seq.length) { ax = seq[0].ax; ay = seq[0].ay; } beam.release(r.value.best);
    const togo = nav.togo(S[H.X], S[H.Y]), cell = real.cellAt(S[H.X], S[H.Y]); if (togo < bestTogo - .12) { bestTogo = togo; since = tick; patience = 0; }
    const plannedWait = !ax && !ay, danger = nearest(real, nav, cell);
    if (plannedWait && tick > 0) { note('wait', danger); waitedOn = danger; } else if (danger >= 0 && waitedOn === danger) { note('dash', danger); waitedOn = -1; }
    if (look && danger >= 0 && !looked[danger] && !mute[danger] && tick > 0 && !S[H.FALL]) { looked[danger] = 1; if (!real.threat[cell]?.length) { note('wait', danger); const w = Math.round(look * rng.range(.6, 1.3)); let q = 0; for (; q < w && !S[H.RESULT] && !S[H.FALL]; q++) act(0, 0); last = [0, 0]; if (q) { chunk.runs.push([q, 0, 0]); all.push([q, 0, 0]); yield chunk; continue; } } }
    const f = cell >= 0 ? real.floor[cell] : -1; if (f >= 0 && ['belt', 'spring', 'catapult', 'lift'].includes(real.parts[f].type)) note('use', f);
    // застревание: 0,8 с без прогресса при попытке идти, долгое ожидание терпим дольше
    if (tick - since > (plannedWait ? 260 : 48) && tick > 30) { if (++patience >= (plannedWait ? 1 : 3)) { patience = 0; since = tick; bestTogo = togo + .6; let c = cell; for (let k = 0; k < 3 && c >= 0; k++) { c = nav.next[c]; if (c >= 0) extra[c] += k === 0 ? 1.4 : .9; } navAt = -1; note('detour', danger); } }
    if (ax || ay) { wob = wob * .6 + (rng.next() * 2 - 1) * noise * .8; const c = Math.sqrt(1 - Math.min(.9, wob * wob)); const bx = Math.round(ax * c - ay * wob), by = Math.round(ax * wob + ay * c); const g = tilt < 1 && dare > .5 ? Math.min(1, tilt + rng.next() * .1) : 1; ax = Math.round(Math.max(-100, Math.min(100, bx)) * g); ay = Math.round(Math.max(-100, Math.min(100, by)) * g); }
    if (diff.beam >= 8 && seq.length > 2 && seq[1].ax === seq[0].ax && seq[1].ay === seq[0].ay && danger < 0) n = MACRO * 2;
    prevCell = cell; let done = 0; for (; done < n && !S[H.RESULT] && !S[H.FALL]; done++) act(ax, ay); last = [ax, ay]; chunk.runs.push([Math.max(1, done), ax, ay]); all.push([Math.max(1, done), ax, ay]); yield chunk;
    if (cmds.length > 4000) break; // страховка от нулевого первого шага
    if (!S[H.STARTED] && cmds.length > 120) { act(0, -100); all.push([1, 0, -100]); }
  }
  return { runs: packRuns(all), notes, ticks: S[H.TICK], hp: S[H.HP], falls: S[H.FALLS], result: S[H.RESULT], best: S[H.BEST], bestTick: S[H.BESTT], explored: beam.ticks, ms: now() - t0 };
}
/** Ближайший по маршруту опасный прибор. */
function nearest(sim: Sim, nav: Nav, c: number): number { for (let k = 0; k < 4 && c >= 0; k++) { for (const i of sim.threat[c]) if (sim.warn[i] || ITEM[sim.parts[i].type].damage || ['sweeper', 'hatch', 'lift'].includes(sim.parts[i].type)) return i; const f = sim.floor[c], b = sim.body[c]; if (f >= 0 && ['lift', 'hatch'].includes(sim.parts[f].type)) return f; if (b >= 0 && sim.parts[b].type === 'gate') return b; c = nav.next[c]; } return -1; }
const now = () => typeof performance === 'undefined' ? 0 : performance.now();
