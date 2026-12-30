import { describe, expect, test } from 'vitest';
import { ITEM, ITEMS, cleanParams, defaults, validateData } from '../src/data/registry';
import type { Dir } from '../src/data/types';
import { FREE, parseDefense, placeError, rotateDef, validate } from '../src/sim/rules';
import { Lab, LAB, def } from './lab';

/** Для каждой детали: физический опыт, который не пройдёт «декорация». */
const FX: Record<string, () => void> = {
  crate() { const l = new Lab([['crate', 5, 6], ['plate', 5, 6]]); l.put(8.5, 6.5).go(120, -1, 0); expect(l.x).toBeCloseTo(5.96 + .245, 1); expect(l.dev(2, 'OUT')).toBe(1); },
  stone() { const l = new Lab([['stone', 5, 6]]); l.put(8.5, 6.5).go(120, -1, 0); expect(l.x).toBeCloseTo(6.245, 2); },
  gel() { const a = new Lab([['gel', 5, 6], ['gel', 6, 6]]).put(6.9, 6.5).go(30, -1, 0), b = new Lab([]).put(6.9, 6.5).go(30, -1, 0); expect((6.9 - a.x) / (6.9 - b.x)).toBeLessThan(.72); const p = (g: boolean) => { const c = new Lab([['piston', 5, 6, 1], ...(g ? [['gel', 7, 6], ['gel', 8, 6]] as [string, number, number][] : [])]); return c.put(7.5, 6.5).go(80).x - 7.5; }; expect(p(false)).toBeCloseTo(1.6, 1); expect(p(true)).toBeLessThan(1.05); },
  ramp() { const l = new Lab([['ramp', 5, 8, 0], ['stone', 5, 7]]); l.put(5.5, 9.4).go(40, 0, -1); expect(l.z).toBeGreaterThan(.95); expect(l.y).toBeLessThan(8); const s = new Lab([['ramp', 5, 8, 0]]).put(4.2, 8.15).go(60, 1, 0); expect(s.x).toBeLessThan(4.8); },
  bridge() { const l = new Lab([['bridge', 1, 3, 0]]).put(1.5, 4.5).go(60, 0, -1); expect(l.y).toBeLessThan(3); expect(l.has('fall')).toBe(false); const n = new Lab([]).put(1.5, 4.5).go(60, 0, -1); expect(n.has('fall')).toBe(true); },
  ice() { const q = [4, 5, 6, 7, 8].map(x => ['ice', x, 6] as [string, number, number]); const l = new Lab(q).put(8.9, 6.5).go(60, -1, 0), x = l.x; l.go(90); expect(x - l.x).toBeGreaterThan(.6); expect(x - l.x).toBeLessThan(.85); },
  hay() { const l = new Lab([['dart', 3, 6, 1], ['hay', 5, 6]]).put(7.5, 6.5).go(126); expect(l.hp).toBe(100); expect(l.has('break', 2)).toBe(true); l.go(126); expect(l.hp).toBe(86); },
  bumper() { const l = new Lab([['gust', 3, 6, 1], ['bumper', 6, 6]]).put(5, 6.5); let back = 0; l.go(80, 0, 0, q => { back = Math.min(back, q.S[9]); }); expect(back).toBeLessThan(-1); expect(l.has('boing')).toBe(true); },
  grate() { const l = new Lab([['dart', 3, 6, 1], ['grate', 5, 6]]).put(7.5, 6.5).go(100); expect(l.hp).toBe(86); l.go(100, -1, 0); expect(l.x).toBeCloseTo(6.245, 1); },
  foam() { const l = new Lab([['spring', 5, 8, 0], ['foam', 5, 6]]).put(5.5, 9.1).go(24, 0, -1).go(60); expect(l.has('soft', 2)).toBe(true); expect(l.y).toBeGreaterThan(6); expect(l.y).toBeLessThan(7); },
  piston() { const l = new Lab([['piston', 3, 6, 1]]).put(4.6, 6.5).go(100); expect(l.hp).toBe(84); expect(l.count('hit')).toBe(1); expect(l.x - 4.6).toBeCloseTo(1.6, 0); expect(l.x).toBeGreaterThan(6.15); },
  belt() { const l = new Lab([['belt', 5, 6, 1]]).put(5.1, 6.5).go(20); expect(l.x - 5.1).toBeCloseTo(1.75 / 3, 1); },
  spring() { const l = new Lab([['spring', 5, 8, 0], ['saw', 5, 7]]).put(5.5, 9.2).go(18, 0, -1); let top = 0; l.go(60, 0, 0, q => top = Math.max(top, q.z)); expect(l.has('launch', 1)).toBe(true); expect(top).toBeGreaterThan(1.3); expect(l.y).toBeLessThan(6.9); expect(l.hp).toBe(100); },
  fan() { const l = new Lab([['fan', 3, 6, 1]]).put(5.5, 6.5).go(60); expect(l.x).toBeGreaterThan(6.5); const s = new Lab([['fan', 3, 6, 1], ['stone', 4, 6]]).put(5.5, 6.5).go(60); expect(s.x).toBeCloseTo(5.5, 3); const g = new Lab([['fan', 3, 6, 1], ['grate', 4, 6]]).put(5.5, 6.5).go(60); expect(g.x).toBeGreaterThan(6.3); },
  magnet() { const l = new Lab([['magnet', 5, 6]]).put(7.5, 6.5).go(60); expect(l.x).toBeLessThan(6.7); },
  sweeper() { const l = new Lab([['sweeper', 5, 6]]).put(7, 6.5).go(200); expect(l.has('push', 1)).toBe(true); expect(l.hp).toBe(100); },
  hatch() { const l = new Lab([['hatch', 5, 6]]).put(5.5, 6.5).go(120); expect(l.has('fall')).toBe(true); expect(l.hp).toBe(68); },
  lift() { const l = new Lab([['lift', 5, 6], ['stone', 5, 5]]).put(5.5, 6.5).go(115); expect(l.z).toBeCloseTo(1, 1); l.go(20, 0, -1); expect(l.y).toBeLessThan(6); expect(l.z).toBe(1); },
  gate() { const l = new Lab([['gate', 5, 6]]).put(5.5, 8).go(28, 0, -1); expect(l.y).toBeCloseTo(7.245, 1); l.go(60, 0, -1); expect(l.y).toBeLessThan(6); const h = new Lab([['gate', 5, 6]]).put(5.5, 8).go(48, 0, -1).go(12).put(5.5, 6.5).go(180); expect(h.dev(1, 'V')).toBe(1); },
  catapult() { const l = new Lab([['catapult', 5, 9, 0]]).put(5.5, 10.2).go(18, 0, -1); let top = 0; l.go(70, 0, 0, q => top = Math.max(top, q.z)); expect(top).toBeGreaterThan(1.8); expect(l.y).toBeLessThan(7); const c = new Lab([['piston', 5, 11, 0], ['crate', 5, 10], ['catapult', 5, 9, 0]]).put(9, 6).go(160); expect(c.has('launch', 3)).toBe(true); expect(c.crate(2, 'Y')).toBeCloseTo(6.5, 1); },
  plate() { const l = new Lab([['plate', 5, 6]]).put(5.5, 6.5).go(2); expect(l.dev(1, 'OUT')).toBe(1); l.go(40, 1, 0); expect(l.dev(1, 'OUT')).toBe(0); },
  trip() { const l = new Lab([['trip', 3, 6, 1]]).put(6.5, 6.5).go(2); expect(l.dev(1, 'OUT')).toBe(1); const w = new Lab([['trip', 3, 6, 1], ['stone', 5, 6]]).put(6.5, 6.5).go(2); expect(w.dev(1, 'OUT')).toBe(0); l.go(40, 0, 1); expect(l.dev(1, 'OUT')).toBe(0); },
  proximity() { for (const r of [1, 2, 3]) { const l = new Lab([['proximity', 5, 6, 0, { radius: r }]]).put(5.5 + r - .1, 6.5).go(2); expect(l.dev(1, 'OUT')).toBe(1); l.put(5.5 + r + .1, 6.5).go(1); expect(l.dev(1, 'OUT')).toBe(0); } },
  impact() { const l = new Lab([['dart', 3, 6, 1], ['impact', 6, 6]]).put(9, 9); let on = 0; l.go(126, 0, 0, q => on += q.dev(2, 'OUT')); expect(on).toBeGreaterThanOrEqual(11); expect(on).toBeLessThanOrEqual(13); },
  timer() { const l = new Lab([['timer', 5, 6, 0, { seconds: 2 }]]).put(9, 9); const t: number[] = []; let p = 0; l.go(480, 0, 0, q => { const o = q.dev(1, 'OUT'); if (o && !p) t.push(q.S[0]); p = o; }); expect(t.length).toBe(4); expect(t[1] - t[0]).toBe(120); },
  delay() { const l = new Lab([['plate', 5, 6], ['delay', 5, 7, 0, { seconds: .7 }]], [[1, 2]]).put(5.5, 6.5); const on = { a: 0, b: 0 }; l.go(60, 0, 0, q => { if (q.dev(1, 'OUT') && !on.a) on.a = q.S[0]; if (q.dev(2, 'OUT') && !on.b) on.b = q.S[0]; }); expect(on.b - on.a).toBe(43); },
  toggle() { const l = new Lab([['plate', 5, 6], ['toggle', 6, 7]], [[1, 2]]).put(5.5, 6.5).go(5); expect(l.dev(2, 'OUT')).toBe(1); l.put(8, 8).go(5); expect(l.dev(2, 'OUT')).toBe(1); l.put(5.5, 6.5).go(5); expect(l.dev(2, 'OUT')).toBe(0); expect(new Lab([['toggle', 6, 7, 0, { initial: true }]]).go(2).dev(1, 'OUT')).toBe(1); },
  and() { const l = new Lab([['crate', 4, 4], ['plate', 4, 4], ['plate', 5, 6], ['and', 6, 7]], [[2, 4], [3, 4, 1]]).put(8, 8).go(5); expect(l.dev(4, 'OUT')).toBe(0); l.put(5.5, 6.5).go(5); expect(l.dev(4, 'OUT')).toBe(1); },
  or() { const l = new Lab([['plate', 4, 4], ['plate', 5, 6], ['or', 6, 7]], [[1, 3], [2, 3, 1]]).put(8, 8).go(5); expect(l.dev(3, 'OUT')).toBe(0); l.put(5.5, 6.5).go(5); expect(l.dev(3, 'OUT')).toBe(1); l.put(4.5, 4.5).go(5); expect(l.dev(3, 'OUT')).toBe(1); },
  counter() { const l = new Lab([['plate', 5, 6], ['counter', 6, 7, 0, { n: 3 }]], [[1, 2]]); const o: number[] = []; for (let k = 0; k < 6; k++) { l.put(5.5, 6.5).go(4); o.push(l.dev(2, 'OUT')); l.put(8, 8).go(25); } expect(o).toEqual([0, 0, 1, 0, 0, 1]); },
  spikes() { const l = new Lab([['spikes', 5, 6]]).put(5.5, 6.5).go(29); expect(l.hp).toBe(100); l.go(20); expect(l.hp).toBe(76); l.go(60); expect(l.hp).toBe(76); },
  saw() { const l = new Lab([['saw', 5, 6]]).put(7, 6.5).go(40, -1, 0); expect(l.hp).toBe(72); expect(l.has('push', 1)).toBe(true); },
  hammer() { const l = new Lab([['hammer', 5, 6, 1]]).put(6.5, 6.5).go(32); expect(l.hp).toBe(100); l.go(10); expect(l.hp).toBe(70); const f = new Lab([['hammer', 5, 6, 1]]).put(7.6, 6.5).go(200); expect(f.hp).toBe(100); },
  mine() { const l = new Lab([['mine', 5, 6]]).put(5.5, 6.5).go(34); expect(l.hp).toBe(100); l.go(4); expect(l.hp).toBe(82); const r = new Lab([['mine', 5, 6]]).put(5.5, 6.5).go(50, 1, 0); expect(r.hp).toBe(100); },
  tar() { const l = new Lab([['tar', 5, 6]]).put(5.5, 6.5).go(30, 1, 0), v = l.S[7]; expect(v).toBeCloseTo(2.95 * .58, 1); l.go(90, 1, 0); expect(l.S[7]).toBeCloseTo(2.95, 1); },
  crumble() { const l = new Lab([['crumble', 5, 6]]).put(5.5, 6.5).go(40); expect(l.has('fall')).toBe(false); l.go(40); expect(l.has('fall')).toBe(true); l.go(90); expect(l.dev(1, 'ON')).toBe(0); const f = new Lab([['crumble', 5, 6]]).put(5.5, 6.5).go(60, 1, 0); expect(f.has('fall')).toBe(false); },
  steam() { const l = new Lab([['steam', 5, 6]]).put(5.5, 6.5); let top = 0; l.go(80, 0, 0, q => top = Math.max(top, q.z)); expect(l.hp).toBe(88); expect(top).toBeGreaterThan(1.05); expect(top).toBeLessThan(1.35); },
  pendulum() { const l = new Lab([['pendulum', 5, 6, 0]]).put(5.5, 5.5).go(100); expect(l.hp).toBe(80); expect(Math.abs(l.x - 5.5)).toBeGreaterThan(.4); const s = new Lab([['pendulum', 5, 6, 0]]).put(5.5, 4).go(200); expect(s.hp).toBe(100); },
  snare() { const l = new Lab([['snare', 5, 6]]).put(4.6, 6.5).go(30, 1, 0), x = l.x; l.go(15, 1, 0); expect(l.x).toBeCloseTo(x, 2); l.go(60, 1, 0); expect(l.x).toBeGreaterThan(x + 1); },
  roller() { const l = new Lab([['roller', 3, 6, 1], ['plate', 5, 6]]).put(9.4, 9); let on = 0; l.go(200, 0, 0, q => on += q.dev(2, 'OUT')); expect(on).toBeGreaterThan(10); const h = new Lab([['roller', 3, 6, 1]]).put(6.5, 6.5).go(150); expect(h.hp).toBe(78); expect(h.x).toBeGreaterThan(6.9); const s = new Lab([['roller', 3, 6, 1], ['stone', 5, 6]]).put(6.5, 6.5).go(200); expect(s.hp).toBe(100); expect(s.has('puff', 1)).toBe(true); },
  dart() { const l = new Lab([['dart', 2, 6, 1]]).put(7.5, 6.5).go(100); expect(l.hp).toBe(86); const f = new Lab([['dart', 2, 6, 1]]).put(9.5, 6.5).go(120); expect(f.hp).toBe(100); },
  cannon() { const l = new Lab([['cannon', 2, 6, 1]]).put(5.5, 6.5).go(120); expect(l.hp).toBe(74); expect(l.x).toBeGreaterThan(5.9); const c = new Lab([['cannon', 2, 6, 1], ['crate', 4, 6]]).put(9, 9).go(120); expect(c.crate(2, 'LIVE')).toBe(0); },
  mortar() { const l = new Lab([['mortar', 5, 8, 0, { aim: [0, -3] }]]).put(5.5, 5.5).go(80); expect(l.hp).toBe(100); l.go(12); expect(l.hp).toBe(76); const m = new Lab([['mortar', 5, 8, 1, { aim: [0, -3] }]]).put(8.5, 8.5).go(100); expect(m.hp).toBe(76); },
  snow() { const l = new Lab([['snow', 3, 6, 1]]).put(6.5, 6.5).go(75); expect(l.hp).toBe(92); l.go(20, 0, 1); expect(l.S[8]).toBeLessThan(2.95 * .72); },
  gust() { const l = new Lab([['gust', 4, 6, 1]]).put(6.5, 6.5).go(90); expect(l.hp).toBe(100); expect(l.x - 6.5).toBeGreaterThan(1.5); expect(l.x - 6.5).toBeLessThan(2); const b = new Lab([['gust', 4, 6, 1]]).put(3, 6.5).go(90); expect(b.x).toBeCloseTo(3, 2); },
  burst() { const l = new Lab([['burst', 3, 6, 1]]).put(6.5, 6.5).go(100); expect(l.hp).toBe(82); expect(l.count('fire', 1)).toBe(3); const s = new Lab([['burst', 3, 6, 1]]).put(6.5, 7.9).go(100); expect(s.hp).toBe(82); },
  tracker() { const l = new Lab([['tracker', 5, 6]]).put(8.5, 8.5).go(100); expect(l.hp).toBe(80); const m = new Lab([['tracker', 5, 6]]).put(8.5, 8.5).go(70, 0, -1); expect(m.hp).toBe(100); const w = new Lab([['tracker', 5, 6], ['stone', 7, 6]]).put(9, 6.5).go(100); expect(w.has('aim')).toBe(false); },
  ricochet() { const l = new Lab([['ricochet', 5, 6, 1], ['stone', 9, 6]]).put(3, 9).go(100); expect(l.has('ding', 1)).toBe(true); const h = new Lab([['ricochet', 5, 6, 1], ['stone', 9, 6]]).put(7.5, 8.2).go(60).put(7.5, 6.5).go(60); expect(h.hp).toBe(83); },
  paint() { const l = new Lab([['paint', 5, 8, 0, { aim: [0, -3] }]]).put(5.5, 5.9).go(85); expect(l.has('splat', 1)).toBe(true); expect(l.S[17]).toBeGreaterThan(0); expect(l.hp).toBe(100); l.go(12, 1, 0); expect(l.S[7]).toBeLessThan(1.2); },
  disc() { const l = new Lab([['disc', 3, 6, 1]]).put(5.9, 6.5).go(60); expect(l.hp).toBe(84); l.go(75); expect(l.hp).toBe(68); },
};
describe('каталог', () => {
  test('таблицы целы, 50 уникальных деталей', () => { expect(validateData()).toEqual([]); expect(Object.keys(FX).sort()).toEqual(ITEMS.map(i => i.id).sort()); });
  test.each(ITEMS.map(i => [i.id, i.name]))('%s «%s»: эффект', id => FX[id]());
  test.each(ITEMS.map(i => i.id))('%s: установка, поворот, сохранение, сброс', id => {
    const [x, y] = id === 'bridge' ? [1, 3] : [5, 6], dirs: Dir[] = id === 'bridge' ? [0, 2] : [0, 1, 2, 3];
    for (const d of dirs) { const q = def([[id, x, y, d]]); expect(validate(LAB, q, FREE)).toBeNull(); expect(parseDefense(JSON.parse(JSON.stringify(q)))).toEqual(q); const l = new Lab([[id, x, y, d]]), a = l.sim.init.slice(); l.put(5.5, 7.5).go(300, .3, -.2); l.sim.restart(); expect(l.sim.S).toEqual(a); }
    if (id !== 'bridge') { const r = rotateDef(def([[id, 2, -1, 1]]), 1); expect([r.parts[0].x, r.parts[0].y, r.parts[0].dir]).toEqual([1, 2, 2]); }
    expect(cleanParams(id, { phase: NaN, seconds: 99, radius: 9, n: 77, aim: [40, 40] })).toBeTruthy(); expect(cleanParams(id, defaults(id))).toEqual(defaults(id));
    expect(placeError(LAB, [], { type: id, x: 7, y: 12, dir: 0, p: defaults(id) })).toBeTruthy(); expect(ITEM[id].cost).toBeGreaterThan(0);
  });
});
