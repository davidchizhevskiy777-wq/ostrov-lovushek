/** Проверка памяти соперника: одна карта и зерно, с историей игрока и без неё. Замер: сколько угроз стоит на привычном пути. */
import { writeFileSync } from 'node:fs';
import { buildDefense, noHabits, type Habits } from '../src/ai/builder';
import { canon, similarity } from '../src/ai/effects';
import { drain } from '../src/ai/prover';
import { MAPS, getMap } from '../src/data/maps';
import { DIFFS } from '../src/data/registry';
import type { Defense, MapDef } from '../src/data/types';
import { Sim } from '../src/sim/sim';
import { terrain, walkable } from '../src/sim/terrain';
/** Привычка: игрок трижды прошёл вдоль левого края проходимой части. */
function leftHabit(m: MapDef): Habits { const h = noHabits(), t = terrain(m); h.runs = 3; h.side = -.3; for (let y = 3; y < m.h - 3; y++) { let n = 0; for (let x = 0; x < m.w && n < 2; x++) if (walkable(t, y * t.w + x)) { h.visits[y * t.w + x] = 3; n++; } } return h; }
const load = (m: MapDef, d: Defense, h: Habits) => { const s = new Sim(m, d); let a = 0, b = 0; for (let c = 0; c < s.w * s.h; c++) { const n = s.threat[c].length; b += n; if (h.visits[c]) a += n; } return b ? a / b : 0; };
const out: unknown[] = [], P = +process.argv[2], N = +process.argv[3]; for (const m of MAPS.filter((_, i) => i % N === P)) for (const d of DIFFS) { const map = getMap(m.id), h = leftHabit(map); let a = 0, b = 0, same = 0; const K = 3; for (let s = 1; s <= K; s++) { const x = drain(buildDefense(map, 1, d, s * 101)), y = drain(buildDefense(map, 1, d, s * 101, h)); a += load(map, x.def, h) / K; b += load(map, y.def, h) / K; if (similarity(canon(x.def.parts, x.def.wires, m.w), canon(y.def.parts, y.def.wires, m.w)) === 1) same++; } out.push({ map: m.id, diff: d.id, without: +a.toFixed(3), with: +b.toFixed(3), unchanged: same }); }
writeFileSync(process.argv[4], JSON.stringify(out));
