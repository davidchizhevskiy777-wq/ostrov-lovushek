/** Детерминированная тригонометрия: одинаковый результат во всех движках JS. */
const PI = 3.141592653589793, TAU = 6.283185307179586;
export function dsin(a: number): number {
  a = a % TAU; if (a > PI) a -= TAU; else if (a < -PI) a += TAU;
  if (a > PI / 2) a = PI - a; else if (a < -PI / 2) a = -PI - a;
  const x = a * a;
  return a * (1 + x * (-1 / 6 + x * (1 / 120 + x * (-1 / 5040 + x * (1 / 362880 - x / 39916800)))));
}
export const dcos = (a: number) => dsin(a + PI / 2);
/** Генератор mulberry32. */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next() { let t = this.s = this.s + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
}
export function hashStr(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
