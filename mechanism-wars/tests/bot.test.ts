import { describe, expect, test } from 'vitest';
import { botRun } from '../src/ai/runner';
import { PLAYER_PROOF, checkReplay, drain, prove, toReplay } from '../src/ai/prover';
import { play } from '../src/ai/search';
import { DIFFS } from '../src/data/registry';
import { MAPS, getMap } from '../src/data/maps';
import type { InputRun } from '../src/data/types';
import { H, Res, Sim, type SimEvent } from '../src/sim/sim';
import { def } from './lab';
import { POLY } from './polygons';

describe('бот на учебных полигонах', () => {
  test.each(POLY.flatMap(p => DIFFS.map(d => [p.name, d.name, p, d] as const)))('%s, %s', (_n, _d, p, d) => {
    const r = drain(botRun(p.map, p.def, d, 7)); expect(r.result).toBe(Res.Finish);
    const s = new Sim(p.map, p.def), ev: SimEvent[] = s.ev = []; play(s, r.runs); expect([s.S[H.RESULT], s.S[H.TICK], s.S[H.HP]]).toEqual([r.result, r.ticks, r.hp]); if (p.uses) expect(ev.some(e => e.k === p.uses)).toBe(true);
  });
});
describe('проверяющий', () => {
  test.each(MAPS.flatMap(m => [false, true].map(f => [m.name, f, m.id] as const)))('чистый остров «%s», зеркало %s', (_n, f, id) => { const m = getMap(id, f), e = def([]), p = drain(prove(m, e, PLAYER_PROOF)); expect(p.ok).toBe(true); expect(p.hp).toBe(100); expect(checkReplay(m, toReplay(m, e, p))).toBeNull(); });
  test.each(POLY.map(p => [p.name, p] as const))('находит путь: %s', (_n, p) => { const r = drain(prove(p.map, p.def, PLAYER_PROOF)); expect(r.ok).toBe(true); });
  const lane = POLY[0].map;
  test('замурованный выход', () => { const r = drain(prove(lane, def([['stone', 2, 5]]), PLAYER_PROOF)); expect(r.ok).toBe(false); expect(r.why).toMatch(/закрыт/); expect(r.at![1]).toBeGreaterThan(5.9); });
  test('диагональная щель уже тела', () => { const m = getMap('cloud'), r = drain(prove(m, def([...Array.from({ length: 7 }, (_, i) => ['stone', i, 8] as [string, number, number]), ...Array.from({ length: 6 }, (_, i) => ['stone', i + 7, 9] as [string, number, number])]), PLAYER_PROOF)); expect(r.ok).toBe(false); expect(r.why).toMatch(/закрыт/); });
  test('ложный путь через вечный удар', () => { const r = drain(prove(lane, def([['saw', 2, 4], ['saw', 2, 5], ['saw', 2, 6]]), { ...PLAYER_PROOF, minHp: 50, noFall: true })); expect(r.ok).toBe(false); expect(r.why).not.toMatch(/закрыт/); });
  test('выход с единственным движущимся окном', () => { const r = drain(prove(lane, def([['gate', 2, 5], ['spikes', 2, 6], ['timer', 0, 7, 0, { seconds: 5 }]], [[3, 1]]), PLAYER_PROOF)); expect(r.ok).toBe(true); });
});
describe('воспроизводимость', () => {
  test('30, 60 и 120 кадров/с дают один итог', () => {
    const p = POLY[1], runs = drain(botRun(p.map, p.def, DIFFS[2], 3)).runs, flat: [number, number][] = runs.flatMap(([n, x, y]: InputRun) => Array.from({ length: n }, () => [x, y] as [number, number])); const out: number[] = [];
    for (const fps of [30, 60, 120, 1e9]) { const s = new Sim(p.map, p.def); if (fps < 1e8) s.ev = []; let acc = 0, i = 0; while (!s.S[H.RESULT] && i < flat.length) { acc += fps > 1e8 ? 1 : 1 / fps; while (acc >= 1 / 60 - 1e-9 && i < flat.length) { acc -= fps > 1e8 ? 1 : 1 / 60; const [x, y] = flat[i++]; s.step(x / 100, y / 100); if (fps > 1e8) break; } } out.push(s.hash()); }
    expect(new Set(out).size).toBe(1);
  });
});
