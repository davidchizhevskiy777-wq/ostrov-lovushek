/** Граф опорных поверхностей и поле оставшегося времени до замка. */
import { ITEM } from '../data/registry';
import { DX, DY } from '../data/types';
import { D, H, HDR, DS, K, type Sim } from '../sim/sim';
import { VOID } from '../sim/terrain';

const SPEED = 2.95, OX = [0, 1, 1, 1, 0, -1, -1, -1], OY = [-1, -1, 0, 1, 1, 1, 0, -1];
export interface NavOpt { hazard?: number; edge?: number; extra?: Float64Array | null; use?: number }
export class Nav {
  readonly w: number; readonly h: number; readonly T: Float64Array; readonly next: Int32Array; readonly adj: Int32Array; readonly aim: Int32Array;
  /** Можно ли дойти хотя бы геометрически. */
  readonly ok: boolean;
  constructor(readonly sim: Sim, opt: NavOpt = {}) {
    const w = this.w = sim.w, h = this.h = sim.h, n = w * h, t = sim.t, S = sim.S, hz = opt.hazard ?? 1, ek = opt.edge ?? .06;
    const T = this.T = new Float64Array(n).fill(Infinity), next = this.next = new Int32Array(n).fill(-1), adj = this.adj = new Int32Array(n * 8).fill(-1); this.aim = new Int32Array(n).fill(-2);
    const kind = new Uint8Array(n), hgt = new Float64Array(n), cost = new Float64Array(n), slow = new Float64Array(n).fill(1), jump = new Int32Array(n).fill(-1); // kind: 0 нет, 1 ровно, 2 пандус, 3 лифт
    const crate = new Set<number>(); for (const i of sim.crates) { const o = HDR + i * DS; if (S[o + K.LIVE]) { const c = sim.cellAt(S[o + K.X], S[o + K.Y]); if (c >= 0) crate.add(c); } }
    for (let c = 0; c < n; c++) {
      const f = sim.floor[c], ft = f < 0 ? '' : sim.parts[f].type, b = sim.body[c], bt = b < 0 ? '' : sim.parts[b].type; let top = sim.top[c]; if (sim.rampDir[c] >= 0) { kind[c] = 2; hgt[c] = sim.rampBase[c]; cost[c] = .02; continue; }
      if (bt === 'hay' && S[HDR + b * DS + D.V]) top += 1; if (crate.has(c)) top += 1; if (top <= VOID || t.surf[c] === 3 || c === t.castle) continue; kind[c] = 1; hgt[c] = top;
      if (bt === 'gate') cost[c] += .9; else if (bt && bt !== 'crate' && bt !== 'hay' && ITEM[bt].height! > 1.05) { kind[c] = 0; continue; }
      if (ft === 'lift') { kind[c] = 3; cost[c] += 1.1; } else if (ft === 'gel') slow[c] = .65; else if (ft === 'tar') { slow[c] = .58; cost[c] += .45; } else if (ft === 'saw') cost[c] += S[HDR + f * DS + D.V] > 0 || !sim.wired[f] ? 9 : 2; else if (ft === 'hatch') cost[c] += .5; else if (ft === 'snare') cost[c] += .75; else if (ft === 'spikes') cost[c] += .5 * hz; else if (ft === 'steam') cost[c] += .5 * hz; else if (ft === 'mine') cost[c] += .35 * hz; else if (ft === 'crumble') cost[c] += .12 * hz;
      else if (ft === 'spring' || ft === 'catapult') { const r = ITEM[ft].range!, d = sim.dir[f], x = c % w + DX[d] * r, y = ((c / w) | 0) + DY[d] * r; jump[c] = -2; if (x >= 0 && y >= 0 && x < w && y < h) { let clear = true; for (let k = 1; k < r; k++) { const m = c + (DX[d] + DY[d] * w) * k; if (sim.top[m] > top + 1.05) clear = false; } const g = y * w + x; if (clear && sim.top[g] > VOID && sim.top[g] <= top + 1.2) jump[c] = g; } cost[c] += (1 - (opt.use ?? .7)) * .8; }
      let edges = 0; const x = c % w, y = (c / w) | 0; for (let d = 0; d < 4; d++) { const a = x + DX[d], q = y + DY[d]; if (a < 0 || q < 0 || a >= w || q >= h || (sim.top[q * w + a] <= VOID && sim.rampDir[q * w + a] < 0)) edges++; } cost[c] += edges * ek;
      for (const i of sim.threat[c]) { const p = ITEM[sim.parts[i].type]; if (p.layer === 'floor' && p.id !== 'mine') continue; const pull = p.id === 'fan' || p.id === 'magnet' || p.id === 'gust' || p.id === 'piston' || p.id === 'sweeper'; cost[c] += hz * ((p.damage ?? 0) * (p.id === 'pendulum' || p.id === 'hammer' || p.id === 'piston' ? .02 : p.id === 'tracker' ? .003 : .009) + (pull ? .1 + edges * .25 : 0)); }
      if (opt.extra) cost[c] += opt.extra[c];
    }
    const hAt = (c: number, d: number) => { if (kind[c] !== 2) return hgt[c]; const r = sim.rampDir[c]; return r === d ? hgt[c] + 1 : ((r + 2) & 3) === d ? hgt[c] : NaN; };
    const step = (a: number, b: number, d: number): boolean => {
      if (!kind[a] || !kind[b]) return false; const ha = hAt(a, d), hb = hAt(b, (d + 2) & 3); if (ha !== ha || hb !== hb) return ha !== ha && hb !== hb && sim.rampDir[a] === sim.rampDir[b] && hgt[a] === hgt[b];
      if (kind[b] === 3) return ha > hb - .3 && ha < hb + 1.5; if (kind[a] === 3) return hb <= ha + 1.2; return hb - ha <= .2; };
    // выход из клетки: для пружины только в точку посадки
    for (let c = 0; c < n; c++) {
      if (!kind[c]) continue; if (jump[c] !== -1) { if (jump[c] >= 0) adj[c * 8] = jump[c]; continue; } const x = c % w, y = (c / w) | 0, s = [false, false, false, false];
      for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= w || b >= h) continue; const q = b * w + a; if (step(c, q, d)) { s[d] = true; adj[c * 8 + d * 2] = q; } }
      if (kind[c] === 1) for (let d = 0; d < 4; d++) { const e = (d + 1) & 3; if (!s[d] || !s[e]) continue; const p = c + DX[d] + DY[d] * w, q = c + DX[e] + DY[e] * w, r = p + DX[e] + DY[e] * w; if (kind[p] !== 1 || kind[q] !== 1 || kind[r] !== 1 || jump[p] !== -1 || jump[q] !== -1) continue; if (step(p, r, e) && step(q, r, d) && cost[p] < 1.5 && cost[q] < 1.5) adj[c * 8 + d * 2 + 1] = r; }
    }
    const rev: number[][] = Array.from({ length: n }, () => []); for (let c = 0; c < n; c++) for (let k = 0; k < 8; k++) { const q = adj[c * 8 + k]; if (q >= 0) rev[q].push(c); }
    const drift = (c: number, d: number, dx: number, dy: number) => { let v = t.fx[c] * dx + t.fy[c] * dy; const f = sim.floor[c]; if (f >= 0 && sim.parts[f].type === 'belt') { const s = S[HDR + f * DS + D.V] * 1.75; v += (DX[sim.dir[f]] * dx + DY[sim.dir[f]] * dy) * s; } return v; };
    // куча по времени
    const heap: number[] = [], key = T; const push = (c: number) => { let i = heap.length; heap.push(c); while (i) { const p = (i - 1) >> 1; if (key[heap[p]] <= key[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = i * 2 + 1; if (a < heap.length && key[heap[a]] < key[heap[m]]) m = a; if (a + 1 < heap.length && key[heap[a + 1]] < key[heap[m]]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
    T[t.goal] = 0; const done = new Uint8Array(n), stack = [t.goal]; heap.length = 0; push(stack[0]);
    while (heap.length) { const c = pop(); if (done[c]) continue; done[c] = 1;
      for (const p of rev[c]) { if (done[p]) continue; let dt: number; const px = p % w, py = (p / w) | 0, cx = c % w, cy = (c / w) | 0;
        if (jump[p] >= 0) dt = ITEM[sim.parts[sim.floor[p]].type].id === 'catapult' ? .98 : .84; else { const dx = cx - px, dy = cy - py, L = Math.sqrt(dx * dx + dy * dy), ux = dx / L, uy = dy / L, v = Math.max(.5, SPEED * (slow[p] + slow[c]) / 2 + (drift(p, 0, ux, uy) + drift(c, 0, ux, uy)) / 2); dt = L / v; }
        const nt = T[c] + dt + cost[c]; if (nt < T[p]) { T[p] = nt; next[p] = c; push(p); } } }
    this.ok = T[t.start] < Infinity;
  }
  /** Оценка оставшегося времени для точки. */
  togo(x: number, y: number): number {
    const w = this.w, cx = x | 0, cy = y | 0; if (x < 0 || y < 0 || cx >= w || cy >= this.h) return 60; const c = cy * w + cx, T = this.T; let b = Infinity;
    if (T[c] < Infinity) { const dx = x - cx - .5, dy = y - cy - .5; b = T[c] + Math.sqrt(dx * dx + dy * dy) / SPEED; for (let k = 0; k < 8; k++) { const q = this.adj[c * 8 + k]; if (q < 0 || T[q] === Infinity) continue; const ex = x - q % w - .5, ey = y - ((q / w) | 0) - .5, L = Math.sqrt(ex * ex + ey * ey); if (L > 1.6) continue; const v = T[q] + L / SPEED; if (v < b) b = v; } return b; }
    for (let k = 0; k < 8; k++) { const a = cx + OX[k], q = cy + OY[k]; if (a < 0 || q < 0 || a >= w || q >= this.h) continue; const e = T[q * w + a]; if (e < Infinity) { const ex = x - a - .5, ey = y - q - .5, v = e + 1.2 + Math.sqrt(ex * ex + ey * ey) / SPEED; if (v < b) b = v; } }
    return b === Infinity ? 60 : b;
  }
  /** Точка впереди по маршруту, до которой видно прямой путь. */
  ahead(c: number): number {
    if (this.aim[c] !== -2) return this.aim[c]; const w = this.w, L = this.sim.t.level; let q = this.next[c], best = q; if (q >= 0) { const x0 = c % w + .5, y0 = ((c / w) | 0) + .5;
      for (let k = 0; k < 3; k++) { const m = this.next[q]; if (m < 0) break; const x1 = m % w + .5, y1 = ((m / w) | 0) + .5, dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy), nx = -dy / len * .3, ny = dx / len * .3; let ok = true;
        for (let s = 1; s < len * 5 && ok; s++) for (const g of [-1, 0, 1]) { const x = x0 + dx * s / (len * 5) + nx * g, y = y0 + dy * s / (len * 5) + ny * g, e = (y | 0) * w + (x | 0); if (this.T[e] === Infinity || Math.abs(L[e] - L[c]) > .1 || this.T[e] > this.T[c] + .15 || this.sim.rampDir[e] >= 0) { ok = false; break; } }
        if (!ok) break; best = m; q = m; } }
    return this.aim[c] = best;
  }
  path(from = this.sim.t.start): number[] { const r = [from]; let c = from; for (let k = 0; k < 500 && c !== this.sim.t.goal; k++) { c = this.next[c]; if (c < 0) return []; r.push(c); } return r; }
}
export { H };
