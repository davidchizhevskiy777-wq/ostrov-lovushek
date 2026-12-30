/** Задания для фонового потока. Один и тот же код работает в Worker и в запасном режиме на главном потоке. */
import { DIFFS } from '../data/registry';
import { getMap } from '../data/maps';
import type { Defense } from '../data/types';
import { buildDefense, type BuildResult, type Habits } from './builder';
import { PLAYER_PROOF, prove, type Proof } from './prover';
import { botRun, type BotChunk, type BotResult } from './runner';
export interface MapRef { map: string; mirrored: boolean }
export type Job =
  | ({ kind: 'prove'; def: Defense } & MapRef)
  | ({ kind: 'bot'; def: Defense; diff: string; seed: number } & MapRef)
  | ({ kind: 'build'; diff: string; round: number; seed: number; habits: Habits; past: Defense[] } & MapRef);
export type Progress = { t: 'p'; p: number; seen: number } | { t: 'c'; c: BotChunk };
export type Result<J extends Job> = J extends { kind: 'prove' } ? Proof : J extends { kind: 'bot' } ? BotResult : BuildResult;
const diffOf = (id: string) => DIFFS.find(d => d.id === id) ?? DIFFS[1];
export function* runJob(j: Job): Generator<Progress | null, unknown> {
  const map = getMap(j.map, j.mirrored);
  if (j.kind === 'prove') { const g = prove(map, j.def, PLAYER_PROOF); let r = g.next(), n = 0; while (!r.done) { if (++n % 40 === 0) yield { t: 'p', p: 0, seen: r.value }; else yield null; r = g.next(); } return r.value; }
  if (j.kind === 'bot') { const g = botRun(map, j.def, diffOf(j.diff), j.seed); let r = g.next(); while (!r.done) { yield r.value.runs.length ? { t: 'c', c: r.value } : null; r = g.next(); } return r.value; }
  const g = buildDefense(map, j.round, diffOf(j.diff), j.seed, j.habits, j.past, 25000); let r = g.next(), last = -1; while (!r.done) { const p = Math.floor(r.value.p * 100); if (p !== last) { last = p; yield { t: 'p', p: r.value.p, seen: r.value.seen }; } else yield null; r = g.next(); } return r.value;
}
