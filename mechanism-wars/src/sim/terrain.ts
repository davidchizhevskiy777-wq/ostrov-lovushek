import { cellInfo } from '../data/maps';
import { DX, DY, type MapDef } from '../data/types';
export const VOID = -99;
/** Разобранный рельеф: общий для всех попыток на карте, не меняется. */
export interface Terrain {
  map: MapDef; w: number; h: number; level: Float64Array; ramp: Int8Array; surf: Uint8Array;
  fx: Float64Array; fy: Float64Array; start: number; goal: number; castle: number;
  startZone: Uint8Array; zone: Uint8Array; dist: Float64Array; d0: number;
}
const cache = new Map<string, Terrain>();
export function terrain(map: MapDef): Terrain {
  const key = map.id + (map.mirrored ? '~' : ''); const hit = cache.get(key); if (hit) return hit;
  const { w, h } = map, n = w * h;
  const t: Terrain = {
    map, w, h, level: new Float64Array(n), ramp: new Int8Array(n).fill(-1), surf: new Uint8Array(n), fx: new Float64Array(n), fy: new Float64Array(n),
    start: map.start[1] * w + map.start[0], goal: map.goal[1] * w + map.goal[0], castle: (map.goal[1] - 1) * w + map.goal[0],
    startZone: new Uint8Array(n), zone: new Uint8Array(n), dist: new Float64Array(n), d0: 1,
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = y * w + x, i = cellInfo(map.rows[y][x]);
    t.level[c] = i.level < 0 ? VOID : i.level; t.ramp[c] = i.ramp; t.surf[c] = i.surf;
    if (Math.abs(x - map.start[0]) <= 1 && Math.abs(y - map.start[1]) <= 1) t.startZone[c] = t.zone[c] = 1;
    if (Math.abs(x - map.goal[0]) <= 1 && Math.abs(y - map.goal[1]) <= 1) t.zone[c] = 1;
  }
  for (const f of map.flows) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) {
    const c = y * w + x; if (t.level[c] > VOID) { t.fx[c] = DX[f.dir] * f.speed; t.fy[c] = DY[f.dir] * f.speed; }
  }
  baseDistances(t); cache.set(key, t); return t;
}
/** Высота грунта у границы клетки в сторону d (для пандуса зависит от стороны). NaN: боковая сторона пандуса. */
export function edgeHeight(t: Terrain, c: number, d: number): number {
  const r = t.ramp[c]; if (r < 0) return t.level[c];
  return r === d ? t.level[c] + 1 : ((r + 2) & 3) === d ? t.level[c] : NaN;
}
export const walkable = (t: Terrain, c: number) => t.level[c] > VOID && t.surf[c] !== 3 && c !== t.castle;
/** Можно ли перейти из a в соседнюю b через сторону d на чистом рельефе. */
export function baseStep(t: Terrain, a: number, b: number, d: number): boolean {
  if (!walkable(t, a) || !walkable(t, b)) return false;
  const ha = edgeHeight(t, a, d), hb = edgeHeight(t, b, (d + 2) & 3);
  if (ha !== ha || hb !== hb) return ha !== ha && hb !== hb && t.ramp[a] === t.ramp[b] && t.level[a] === t.level[b];
  return hb - ha <= .2;
}
function baseDistances(t: Terrain) {
  const n = t.w * t.h, D = t.dist.fill(Infinity), done = new Uint8Array(n); D[t.goal] = 0;
  for (;;) {
    let c = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i] && D[i] < best) { best = D[i]; c = i; }
    if (c < 0) break; done[c] = 1; const x = c % t.w, y = (c / t.w) | 0;
    for (let d = 0; d < 4; d++) {
      const px = x + DX[d], py = y + DY[d]; if (px < 0 || py < 0 || px >= t.w || py >= t.h) continue;
      const p = py * t.w + px; if (baseStep(t, p, c, (d + 2) & 3) && best + 1 < D[p]) D[p] = best + 1;
      // диагональ: только если оба прямых хода открыты
      const e = (d + 1) & 3, qx = x + DX[e], qy = y + DY[e], rx = px + DX[e], ry = py + DY[e];
      if (qx < 0 || qy < 0 || qx >= t.w || qy >= t.h || rx < 0 || ry < 0 || rx >= t.w || ry >= t.h) continue;
      const q = qy * t.w + qx, r = ry * t.w + rx;
      if (baseStep(t, r, p, (e + 2) & 3) && baseStep(t, r, q, (d + 2) & 3) && baseStep(t, p, c, (d + 2) & 3) && baseStep(t, q, c, (e + 2) & 3) && best + Math.SQRT2 < D[r]) D[r] = best + Math.SQRT2;
    }
  }
  t.d0 = D[t.start];
}
export const progressAt = (t: Terrain, c: number) => { const d = t.dist[c]; return d === Infinity ? 0 : Math.min(.99, Math.max(0, 1 - d / t.d0)); };
