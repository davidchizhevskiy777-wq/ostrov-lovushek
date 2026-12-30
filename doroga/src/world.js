// Карта мира: дорога, речка, рельеф, маски для травы и список препятствий.
import * as T from 'three';
import { U, clamp, lerp, sstep, vnoise, fbm, rng } from './core.js';

export const SIZE = 420, X0 = -210, Z0 = -360, N = 1024, TX = SIZE / N; // квадрат мира в метрах
const V = (x, z) => new T.Vector3(x, 0, z);
export const PATH = new T.CatmullRomCurve3([V(-3, 16), V(1, 4), V(5, -14), V(-2, -34), V(-13, -54), V(-11, -76), V(2, -98), V(10, -118), V(11, -130), V(11, -143), V(5, -160), V(-9, -180), V(-13, -202), V(1, -222), V(11, -244), V(4, -266), V(0, -282)], false, 'centripetal');
export const RIVER = new T.CatmullRomCurve3([V(-420, -190), V(-280, -160), V(-215, -150), V(-160, -140), V(-110, -127), V(-60, -134), V(-22, -129), V(11, -130.5), V(45, -139), V(85, -158), V(125, -188), V(165, -206), V(230, -226), V(330, -270), V(460, -300)], false, 'centripetal');
export const PLEN = PATH.getLength(), P = PATH.getSpacedPoints(600), RV = RIVER.getSpacedPoints(900);
export const BRIDGE = { x: 11, z: -130.4, L: 9.2, w: 2.1 }, INN = { x: 0, z: -297, y: 3.2, r: 15 };
// отметки вдоль дороги: где начинается что (доля длины 0..1)
const sAt = z => { let b = 0; for (let i = 0; i < P.length; i++) if (Math.abs(P[i].z - z) < Math.abs(P[b].z - z)) b = i; return b / (P.length - 1); };
export const S = { lane0: sAt(-34), lane1: sAt(-92), river: sAt(-130), wood: sAt(-162), deep: sAt(-205), inn: sAt(-276) };

const pathY = s => { const k = [[0, 6.6], [S.lane0 * .6, 6.2], [S.lane0 + .05, 4.2], [S.lane1, 2.9], [S.river - .035, 1.35], [S.river + .035, 1.35], [S.wood, 2.4], [S.deep, 2.9], [S.inn, INN.y], [1, INN.y]]; for (let i = 1; i < k.length; i++) if (s <= k[i][0]) return lerp(k[i - 1][1], k[i][1], sstep(k[i - 1][0], k[i][0], s)); return INN.y; };
export const forestAt = (x, z) => { const e = (fbm(x * .03 + 9, z * .03, 3) - .5) * 26; return sstep(-146, -164, z + e * .6) * sstep(130, 85, Math.abs(x) + e); };
// естественный рельеф без дороги и реки: мягкие холмы, дальше выше
export function natural(x, z) {
  const f = forestAt(x, z), hills = (fbm(x * .013 + 3, z * .013 + 7, 4) - .5) * 15 + (fbm(x * .05, z * .05 + 20, 3) - .5) * 2.4, r = Math.hypot(x * .9, (z + 130) * .75);
  let h = lerp(6.4 + hills, 3.6 + hills * .22 + (fbm(x * .12, z * .12, 3) - .5) * 1.3, f); h += sstep(110, 380, r) * (18 + (fbm(x * .006, z * .006 + 4, 4) - .35) * 62) * sstep(0, 90, distRiverFar(x, z)); h += 46 * Math.exp(-((x - 262) ** 2 + (z + 300) ** 2) / 5600); return h;
}
const RF = RV.filter((p, i) => i % 12 === 0); const distRiverFar = (x, z) => { let d = 1e9; for (const p of RF) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d); };

const D = new Float32Array(N * N).fill(60), SS = new Float32Array(N * N), DR = new Float32Array(N * N).fill(60); export const Ht = new Float32Array(N * N);
const gx = x => (x - X0) / TX - .5, gz = z => (z - Z0) / TX - .5;
function splat(pts, arr, R, sArr) { const n = Math.ceil(R / TX); pts.forEach((p, k) => { const cx = Math.round(gx(p.x)), cz = Math.round(gz(p.z)); for (let j = Math.max(0, cz - n); j <= Math.min(N - 1, cz + n); j++) for (let i = Math.max(0, cx - n); i <= Math.min(N - 1, cx + n); i++) { const dx = (i + .5) * TX + X0 - p.x, dz = (j + .5) * TX + Z0 - p.z, d = Math.sqrt(dx * dx + dz * dz), q = j * N + i; if (d < arr[q]) { arr[q] = d; if (sArr) sArr[q] = k / (pts.length - 1); } } }); }
export const dells = []; // уютные вмятины на лугу
export const canopy = new Float32Array(N * N); // тень от крон, заполняют деревья
export function buildLand() {
  splat(P.filter((p, i) => i % 2 === 0), D, 34, SS); splat(RV.filter((p, i) => i % 1 === 0), DR, 26); const r = rng(12);
  for (const [x, z, R, d] of [[-14, -6, 7, 1.5], [24, -22, 9, 1.9], [14, 8, 6, 1.2], [38, -52, 11, 2.2], [-28, -24, 8, 1.6], [22, -74, 8, 1.5], [54, -20, 12, 2.2], [-34, -70, 9, 1.4], [30, -104, 9, 1.2]]) dells.push({ x, z, R, d });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, x = (i + .5) * TX + X0, z = (j + .5) * TX + Z0, s = SS[q], d = D[q], dr = DR[q]; let h = i % 4 || j % 4 ? 0 : natural(x, z); Ht[q] = h; }
  // крупный рельеф считаем на редкой сетке и сглаживаем
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (i % 4 || j % 4) { const a = i & ~3, b = j & ~3, a1 = Math.min(a + 4, N - 4), b1 = Math.min(b + 4, N - 4), u = (i - a) / 4, v = (j - b) / 4; Ht[j * N + i] = lerp(lerp(Ht[b * N + a], Ht[b * N + a1], u), lerp(Ht[b1 * N + a], Ht[b1 * N + a1], u), v); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, x = (i + .5) * TX + X0, z = (j + .5) * TX + Z0, d = D[q], dr = DR[q]; let h = Ht[q];
    for (const e of dells) { const k = ((x - e.x) ** 2 + (z - e.z) ** 2) / (e.R * e.R); if (k < 6) h -= e.d * Math.exp(-k * 1.4) * (1 + .3 * vnoise(x * .4, z * .4)); }
    h += (vnoise(x * .45, z * .45) - .5) * .28;
    if (d < 34) { const s = SS[q], y = pathY(s), lane = sstep(S.lane0 - .03, S.lane0 + .07, s) * sstep(S.lane1 + .02, S.lane1 - .06, s), wob = (vnoise(x * .25 + 50, z * .25) - .5) * 1.6;
      h = lerp(y, h, sstep(3.2, 27, d)); const bank = lane * (2.5 + (vnoise(s * 60, x > 0 ? 1 : 5) - .5) * .9) * sstep(1.9, 5.2, d + wob * .6) * sstep(24, 9, d); h += bank; h -= .1 * sstep(1.7, .9, d) + .05 * Math.exp(-(((d - .78) / .26) ** 2)); }
    { const k = Math.hypot(x - INN.x, (z - INN.z) * 1.05); h = lerp(INN.y, h, sstep(13, 24, k)); }
    if (dr < 26) { const wob = (vnoise(x * .18, z * .18 + 9) - .5) * 1.8, e = dr + wob, bed = -1.5 + .5 * vnoise(x * .3, z * .3); h = lerp(Math.min(h, 1.15 + sstep(8, 24, e) * 2.2), h, sstep(9, 24, e)); h = lerp(bed, h, sstep(2.2, 7.6, e)); }
    Ht[q] = h;
  }
  const hf = new Uint16Array(N * N), F = T.DataUtils.toHalfFloat; for (let q = 0; q < N * N; q++) hf[q] = F(clamp(Ht[q], -8, 120));
  const t = new T.DataTexture(hf, N, N, T.RedFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; U.uHM.value = t; U.uHB.value.set(X0, Z0, 1 / SIZE, SIZE);
}
const at = (A, x, z) => { const a = clamp(gx(x), 0, N - 1.001), b = clamp(gz(z), 0, N - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * N + i; return (A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + N] * (1 - u) + A[q + N + 1] * u) * v; };
export const hAt = (x, z) => at(Ht, x, z), dPath = (x, z) => at(D, x, z), dRiver = (x, z) => at(DR, x, z), canopyAt = (x, z) => at(canopy, x, z);
export const sPath = (x, z) => { const i = clamp(Math.round(gx(x)), 0, N - 1), j = clamp(Math.round(gz(z)), 0, N - 1); return SS[j * N + i]; };
export function shadeSpot(x, z, R, k) { const n = Math.ceil(R / TX), cx = Math.round(gx(x)), cz = Math.round(gz(z)); for (let j = Math.max(0, cz - n); j <= Math.min(N - 1, cz + n); j++) for (let i = Math.max(0, cx - n); i <= Math.min(N - 1, cx + n); i++) { const d = Math.hypot(i - cx, j - cz) * TX / R; if (d < 1) { const q = j * N + i; canopy[q] = 1 - (1 - canopy[q]) * (1 - k * (1 - d * d)); } } }
// маски: R расстояние до дороги, G лес, B рост травы, A тень крон
export function buildMask(bare = []) {
  const m = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, x = (i + .5) * TX + X0, z = (j + .5) * TX + Z0, f = forestAt(x, z), d = D[q]; let g = 1; g *= sstep(.15, .5, Ht[q] + .25); g *= lerp(1, .5 + .35 * vnoise(x * .2, z * .2), f); const n = vnoise(x * .9, z * .9);
    g *= lerp(.17 + .1 * n, 1, sstep(.9, 2.6, d + n * .7)); const e = Math.abs(d - .78 - (n - .5) * .3); g *= lerp(.0, 1, sstep(.12, .34, e)); const k = Math.hypot(x - INN.x, z - INN.z); g *= sstep(10, 17, k + n * 3); for (const b of bare) { const w = Math.hypot(x - b[0], z - b[1]); if (w < b[2] + 1) g *= sstep(b[2] * .8, b[2] + .7, w); }
    m[q * 4] = clamp(d / 8) * 255; m[q * 4 + 1] = f * 255; m[q * 4 + 2] = clamp(g) * 255; m[q * 4 + 3] = clamp(canopy[q]) * 255; }
  const t = new T.DataTexture(m, N, N, T.RGBAFormat, T.UnsignedByteType); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uMM.value = t;
}
/* ---------- препятствия ---------- */
export const solids = []; // {x,z,r} круги; {x,z,w,d,a} прямоугольники с поворотом
const cell = new Map(), CK = 8, key = (a, b) => a * 1000 + b;
export function solid(o) { solids.push(o); const R = o.r ?? Math.hypot(o.w, o.d) / 2; for (let a = Math.floor((o.x - R - 1) / CK); a <= Math.floor((o.x + R + 1) / CK); a++) for (let b = Math.floor((o.z - R - 1) / CK); b <= Math.floor((o.z + R + 1) / CK); b++) { const k = key(a, b); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(o); } }
export const near = (x, z) => cell.get(key(Math.floor(x / CK), Math.floor(z / CK))) || [];
export function pushOut(p, r, list) { // вытолкнуть круг радиуса r из всех препятствий
  for (let k = 0; k < 2; k++) for (const o of list || near(p.x, p.z)) {
    if (o.r) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    else { const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), dx = p.x - o.x, dz = p.z - o.z; let u = dx * c - dz * s, v = dx * s + dz * c; const hw = o.w / 2, hd = o.d / 2, nx = clamp(u, -hw, hw), nz = clamp(v, -hd, hd), ex = u - nx, ez = v - nz, e = Math.hypot(ex, ez); if (e >= r) continue; if (e > 1e-4) { u = nx + ex / e * r; v = nz + ez / e * r; } else if (hw - Math.abs(u) < hd - Math.abs(v)) u = Math.sign(u) * (hw + r); else v = Math.sign(v) * (hd + r); p.x = o.x + u * c + v * s; p.z = o.z - u * s + v * c; }
  }
}
// мост: высота настила, если точка на нём
export function deckY(x, z) { const u = Math.abs(z - BRIDGE.z), v = Math.abs(x - BRIDGE.x); if (u > BRIDGE.L || v > BRIDGE.w) return -99; const t = u / BRIDGE.L; return 1.32 + 1.55 * (1 - t * t); }
export const groundAt = (x, z) => Math.max(hAt(x, z), deckY(x, z));
