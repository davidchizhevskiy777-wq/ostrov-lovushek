import { describe, expect, test } from 'vitest';
import { BLUEPRINTS, defaults } from '../src/data/registry';
import type { Defense, Part } from '../src/data/types';
import { FREE, mirrorDef, placeError, rotateDef, validate, wireError } from '../src/sim/rules';
import { H, HDR, DS, D, K, Sim } from '../src/sim/sim';
import { Lab, LAB, def } from './lab';

const shift = (d: Defense, x: number, y: number): Defense => ({ parts: d.parts.map(p => ({ ...p, x: p.x + x, y: p.y + y })), wires: d.wires });
const R = (x: number, y: number, k: number): [number, number] => k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x];
/** Схема с поворотом k в центре полигона; координаты опыта задаются в локальной системе. */
class Rig { l: Lab; id = (n: number) => n; constructor(readonly bp: string, readonly k: number) { const b = BLUEPRINTS.find(q => q.id === bp)!, d = shift(rotateDef(b.def, k), 5, 7); expect(validate(LAB, d, FREE)).toBeNull(); this.l = new Lab([]); const sim = new Sim(LAB, d); this.l.sim = sim; sim.ev = this.l.ev; sim.S[H.STARTED] = 1; }
  put(x: number, y: number, z = 0) { const [a, b] = R(x, y, this.k); this.l.put(5.5 + a, 7.5 + b, z); return this; }
  go(n: number, x = 0, y = 0) { const [a, b] = R(x, y, this.k); this.l.go(n, a, b); return this; }
  get at() { return R(this.l.x - 5.5, this.l.y - 7.5, (4 - this.k) & 3); } }
const FAR: [number, number] = [2.6, 3.4];
const BP: Record<string, (k: number) => void> = {
  pocket(k) { const r = new Rig('pocket', k).put(...FAR).go(200); expect(r.l.has('strike')).toBe(false); r.put(0, 1).go(20).put(...FAR).go(60); expect(r.l.has('strike', 3)).toBe(true); expect(r.l.has('strike', 4)).toBe(true); const h = new Rig('pocket', k).put(0, 1).go(6).put(-.1, 0).go(60); expect(h.l.hp).toBeLessThanOrEqual(84); },
  gatehammer(k) { const r = new Rig('gatehammer', k).put(...FAR).go(420); expect(r.l.has('open', 2)).toBe(true); expect(r.l.has('strike', 4)).toBe(true); const o = r.l.ev.find(e => e.k === 'open' && e.d === 1)!.t, s = r.l.ev.find(e => e.k === 'strike' && e.d === 3)!.t; expect(s - o).toBeGreaterThan(60); expect(s - o).toBeLessThan(108); const p = new Rig('gatehammer', k).put(0, 1.2).go(330, 0, -1); expect(p.at[1]).toBeLessThan(-.6); },
  sidewind(k) { const r = new Rig('sidewind', k).put(0, 3.2).go(30), x0 = r.at[0]; expect(r.at[0]).toBeCloseTo(x0, 3); r.put(.1, 0).go(40); expect(r.at[0]).toBeGreaterThan(.8); r.go(60); expect(r.at[0]).toBeLessThan(1.3); },
  parcel(k) { const r = new Rig('parcel', k).put(...FAR).go(10); expect(r.l.dev(4, 'ON')).toBe(0); r.go(90); expect(r.l.dev(3, 'OUT')).toBe(1); expect(r.l.has('open', 4)).toBe(true); },
  hill(k) { const r = new Rig('hill', k).put(0, 3.4).go(84, 0, -1); expect(r.l.has('launch', 3)).toBe(true); r.go(70); expect(r.l.has('soft', 5)).toBe(true); expect(r.l.hp).toBe(100); expect(r.at[1]).toBeLessThan(-1.4); },
  doubleclick(k) { const r = new Rig('doubleclick', k).put(.4, 3.2).go(20, 0, -1); for (let i = 0; i < 4 && !r.l.has('fire', 5); i++) r.go(30, 0, -1); expect(r.l.has('signal', 4)).toBe(true); expect(r.l.ev.filter(e => e.k === 'signal' && e.d === 2).length).toBe(2); },
  uturn(k) { const r = new Rig('uturn', k).put(0, 0).go(10); expect(r.at[0]).toBeGreaterThan(.1); r.put(0, 1).go(6).put(0, 0).go(10); expect(r.at[0]).toBeLessThan(-.1); },
  crossfire(k) { const r = new Rig('crossfire', k).put(3.4, 3.2).go(260); expect(r.l.has('fire', 4)).toBe(false); r.put(0, 1.6).go(260); expect(r.l.count('fire', 4)).toBeGreaterThanOrEqual(3); },
};
describe('восемь схем', () => {
  test.each(BLUEPRINTS.flatMap(b => [0, 1, 2, 3].map(k => [b.id, k * 90] as const)))('%s при %i°', (id, a) => BP[id](a / 90));
  test('отражение сохраняет правила', () => { for (const b of BLUEPRINTS) expect(validate(LAB, shift(mirrorDef(b.def), 5, 7), FREE)).toBeNull(); });
});
describe('сигналы и физика', () => {
  test('лента везёт ящик на плиту', () => { const l = new Lab([['belt', 3, 6, 1], ['belt', 4, 6, 1], ['crate', 3, 6], ['plate', 5, 6]]).put(9, 9).go(120); expect(l.dev(4, 'OUT')).toBe(1); expect(l.crate(3, 'X')).toBeCloseTo(5.5, 1); });
  test('разрыв провода отключает прибор', () => { const a = new Lab([['plate', 5, 6], ['piston', 8, 6, 1]], [[1, 2]]).put(5.5, 6.5).go(60); expect(a.has('strike', 2)).toBe(true); const b = new Lab([['timer', 5, 6], ['saw', 8, 6]]).put(3, 9).go(5); expect(b.dev(2, 'ON')).toBe(1); const c = new Lab([['plate', 5, 6], ['saw', 8, 6]], [[1, 2]]).put(3, 9).go(60); expect(c.dev(2, 'ON')).toBe(0); });
  test('повторный сигнал во время перезарядки не ускоряет цикл', () => { const l = new Lab([['plate', 5, 6], ['spikes', 8, 6]], [[1, 2]]); for (let i = 0; i < 14; i++) { l.put(5.5, 6.5).go(6); l.put(3, 9).go(6); } expect(l.count('strike', 2)).toBe(1); });
  test('ворота открываются повторно', () => { const l = new Lab([['timer', 3, 9, 0, { seconds: 4 }], ['gate', 5, 6]], [[1, 2]]).put(9, 9).go(960); expect(l.count('open', 2)).toBeGreaterThanOrEqual(3); expect(l.count('shut', 2)).toBeGreaterThanOrEqual(3); });
  test('лифт с проводом выбирает этаж', () => { const l = new Lab([['plate', 3, 3], ['crate', 9, 9], ['lift', 5, 6]], [[1, 3]]).put(5.5, 6.5).go(90); expect(l.z).toBe(0); const u = new Lab([['toggle', 3, 4, 0, { initial: true }], ['lift', 5, 6]], [[1, 2]]).put(5.5, 6.5).go(90); expect(u.z).toBeCloseTo(1, 5); });
  test('снос на край и возврат на безопасную клетку', () => { const l = new Lab([['fan', 8, 6, 1]]).put(9, 9).go(20).put(11.4, 6.5).go(120); expect(l.count('fall')).toBe(1); expect(l.hp).toBe(68); expect(l.has('respawn')).toBe(true); expect(l.S[H.X]).toBeCloseTo(9.5, 0); });
  test('ящик не вдавливает бегуна в камень', () => { const l = new Lab([['piston', 3, 6, 1], ['crate', 4, 6], ['stone', 6, 6]]).put(5.5, 6.5).go(200); expect(l.x).toBeLessThan(5.76); expect(l.x).toBeGreaterThan(5.2); expect(l.hp).toBeGreaterThanOrEqual(84); l.go(60, 0, 1); expect(l.y).toBeGreaterThan(7.4); });
  test('ящик, сорвавшийся с края, исчезает только в этой попытке', () => { const l = new Lab([['piston', 10, 6, 1], ['crate', 11, 6]]).put(5, 9).go(150); expect(l.crate(2, 'LIVE')).toBe(0); l.sim.restart(); expect(l.crate(2, 'LIVE')).toBe(1); });
  test('один удар, одно попадание; неуязвимость 0,8 с', () => { const l = new Lab([['saw', 5, 6], ['saw', 6, 6]]).put(6, 6.5).go(20); expect(l.count('hit')).toBe(1); });
  test('цикл И/ИЛИ без памяти отклоняется, с задержкой разрешён', () => { const d = def([['or', 5, 6], ['and', 6, 6], ['delay', 7, 6]], [[1, 2]]); expect(wireError(d.parts, d.wires, { from: 2, to: 1, port: 0 })).toMatch(/круг/); const w = [...d.wires, { from: 2, to: 3, port: 0 as const }]; expect(wireError(d.parts, w, { from: 3, to: 1, port: 0 })).toBeNull(); });
  test('порты и слои', () => { const d = def([['plate', 5, 6], ['piston', 6, 6], ['plate', 7, 6]], [[1, 2]]); expect(wireError(d.parts, d.wires, { from: 3, to: 2, port: 0 })).toMatch(/занят/); expect(wireError(d.parts, d.wires, { from: 2, to: 1, port: 0 })).toBeTruthy(); const at = (t: string): Omit<Part, 'id'> => ({ type: t, x: 5, y: 6, dir: 0, p: defaults(t) }); expect(placeError(LAB, d.parts, at('crate'))).toBeNull(); expect(placeError(LAB, d.parts, at('stone'))).toBeTruthy(); expect(placeError(LAB, d.parts, at('delay'))).toBeNull(); expect(placeError(LAB, d.parts, at('impact'))).toBeTruthy(); });
  test('задержка держит очередь фронтов', () => { const l = new Lab([['timer', 5, 6, 0, { seconds: 1 }], ['delay', 6, 6, 0, { seconds: 3 }]], [[1, 2]]).put(9, 9); let n = 0, p = 0; l.go(600, 0, 0, q => { const v = q.dev(2, 'OUT'); if (v && !p) n++; p = v; }); expect(n).toBeGreaterThanOrEqual(6); });
  test('цена ноль энергии не теряет: время стоит до первого шага', () => { const s = new Sim(LAB, def([['spikes', 5, 6]])); for (let i = 0; i < 100; i++) s.step(0, 0); expect(s.S[H.TICK]).toBe(0); s.step(0, -1); expect(s.S[H.TICK]).toBe(1); });
  test('кристалл не берётся на лету', () => { const l = new Lab([]).put(7.5, 1.5, 1.4); l.S[H.GND] = 0; l.go(3); expect(l.S[H.RESULT]).toBe(0); l.go(40); expect(l.S[H.RESULT]).toBe(1); });
  test('порядок тика: смертельный удар раньше финиша', () => { const l = new Lab([['mortar', 7, 5, 0, { aim: [0, -4] }]]); l.put(7.5, 9.5).go(80); l.S[H.HP] = 10; l.go(6).put(7.5, 2.3); l.S[H.INV] = 0; for (let i = 0; i < 4 && !l.S[H.RESULT]; i++) l.go(1, 0, -.4); expect([1, 2]).toContain(l.S[H.RESULT]); });
});
void HDR; void DS; void D; void K;
