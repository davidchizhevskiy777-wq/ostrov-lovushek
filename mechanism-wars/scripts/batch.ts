/** Серия генераций защиты: 8 островов × 4 сложности × 10 зёрен. Каждый проект проверяется независимо от строителя.
 *  Запуск части: node batch.mjs <часть> <частей> <файл.jsonl> */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { buildDefense } from '../src/ai/builder';
import { canon } from '../src/ai/effects';
import { certify, checkReplay, drain, toReplay } from '../src/ai/prover';
import { MAPS, getMap } from '../src/data/maps';
import { DIFFS, RULES, costOf } from '../src/data/registry';
import type { Replay } from '../src/data/types';
import { limitsFor, parseDefense, validate } from '../src/sim/rules';
import { hashStr } from '../src/sim/math';
import { Sim } from '../src/sim/sim';
const part = +process.argv[2], parts = +process.argv[3], file = process.argv[4], had = new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); return `${r.map}/${r.diff}/${r.n}`; }) : []);
const jobs = MAPS.flatMap(m => DIFFS.flatMap(d => Array.from({ length: 10 }, (_, n) => ({ m, d, n })))).filter((_, i) => i % parts === part);
for (const { m, d, n } of jobs) {
  if (had.has(`${m.id}/${d.id}/${n}`)) continue; const round = n % 3, seed = hashStr(`batch:${m.id}:${d.id}:${n}`), mirrored = n % 2 === 1, map = getMap(m.id, mirrored), t0 = performance.now(), b = drain(buildDefense(map, round, d, seed)), ms = performance.now() - t0;
  // независимая проверка: через JSON, как после сохранения
  const def = parseDefense(JSON.parse(JSON.stringify(b.def)))!, rep = JSON.parse(JSON.stringify(toReplay(map, def, b.proof))) as Replay, lim = limitsFor(round), rule = validate(map, def, lim), again = checkReplay(map, rep), c = certify(new Sim(map, def), rep.runs);
  appendFileSync(file, JSON.stringify({ map: m.id, diff: d.id, n, seed, round, mirrored, energy: lim.energy, cost: costOf(def.parts), parts: def.parts.length, wires: def.wires.length, links: b.stats.links, rule, replay: again, ok: !rule && !again && c.ok && def.parts.length > 0, ticks: c.ticks, reserve: RULES.match.runSeconds * 60 - c.ticks, hp: c.hp, falls: c.falls, minHp: d.minHp, rework: b.stats.rework, fallback: b.stats.fallback, candidates: b.stats.candidates, proofs: b.stats.proofs, naive: Math.round(b.stats.naive), ms: Math.round(ms), key: canon(def.parts, def.wires, m.w), types: def.parts.map(p => p.type) }) + '\n');
}
