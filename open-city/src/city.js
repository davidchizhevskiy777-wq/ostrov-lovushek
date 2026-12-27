// Генератор города из зерна: дороги, рельеф, дома, реквизит, тросы. Без графики — тот же код гоняют тесты.
import { rng, clamp, lerp, smooth, hash } from './core.js';
export const SIZE = 1200, WATER = -3.2, BED = -8, RZ0 = 680, RZ1 = 770;
export const DN = ['Меридиан', 'Старые Кварталы', 'Набережная', 'Южный', 'Литейный', 'Холмы'];
export const DINFO = [ // люди день/ночь, приезд полиции, доля камер, машины
  { day: 34, night: 6, cop: 35, cam: .8, cars: 1 }, { day: 28, night: 18, cop: 60, cam: .3, cars: .6 }, { day: 22, night: 20, cop: 45, cam: .5, cars: .7 },
  { day: 16, night: 5, cop: 75, cam: .2, cars: .6 }, { day: 9, night: 4, cop: 100, cam: .15, cars: .6 }, { day: 5, night: 2, cop: 130, cam: .1, cars: .4 }];
export const districtAt = (x, z) => z < 255 || (x > 866 && z < 600) ? 5 : z < 600 ? (x < 440 ? 1 : 0) : z < 770 || (x < 640 && z < 846) ? 2 : x < 606 ? 3 : 4;
export const F = { solid: 1, grab: 2, prop: 4, glass: 8, soft: 16 };
// Типы предметов: размеры, масса, порог поломки (м/с для машины и тела), предел нагрузки, обломки
export const PT = {
  lamp: { w: .3, h: 6.2, d: .3, v: 9, m: 120, n: 3, c: 0x5b636b, r: 230, heal: 18 }, tl: { w: .3, h: 4.6, d: .3, v: 9, m: 130, n: 3, c: 0x3c4248, r: 190, heal: 18 },
  tree: { w: .5, h: 3.2, d: .5, v: 11, m: 400, n: 5, c: 0x5f8a3c, r: 250, heal: 72 }, pine: { w: .5, h: 3, d: .5, v: 11, m: 400, n: 5, c: 0x3f6b45, r: 250, heal: 72 },
  bush: { w: 1.6, h: 1, d: 1.6, v: 4, m: 30, n: 5, c: 0x5b8f43, r: 110, heal: 48, soft: 1 },
  bench: { w: 1.8, h: .5, d: .55, v: 5, m: 45, n: 4, c: 0x9c6b3f, r: 100, heal: 24 }, bin: { w: .5, h: .95, d: .5, v: 3.5, m: 18, n: 3, c: 0x4a6b5d, r: 90, heal: 24 },
  hydrant: { w: .36, h: .8, d: .36, v: 8, m: 90, n: 2, c: 0xd2452f, r: 90, heal: 18 }, kiosk: { w: 3.2, h: 2.7, d: 2.3, v: 5, m: 300, n: 11, c: 0x3d8f86, r: 200, heal: 24 },
  stall: { w: 2.4, h: 2.35, d: 1.5, v: 4, m: 90, n: 9, c: 0xd9803a, r: 150, heal: 24 }, fence: { w: 3, h: 1.05, d: .1, v: 5, m: 45, n: 4, c: 0x6d7a80, r: 110, heal: 24 },
  hfence: { w: 3, h: 2.1, d: .1, v: 5, m: 50, n: 4, c: 0x8a9a8c, r: 130, heal: 24 }, ac: { w: .95, h: .65, d: .5, v: 4, m: 35, n: 3, c: 0xe4e6e3, r: 130, cap: 110, heal: 48 },
  sign: { w: 2.6, h: .8, d: .22, v: 4, m: 40, n: 4, c: 0xffffff, r: 190, cap: 160, heal: 48 }, awning: { w: 3, h: .18, d: 1.5, v: 3, m: 20, n: 4, c: 0xd55a4a, r: 160, cap: 90, soft: 1, heal: 24 },
  glass: { w: 3, h: 2.7, d: .08, v: 3, m: 20, n: 0, c: 0xcfe6ee, r: 130, heal: 12, glass: 1 }, stop: { w: 4, h: 2.5, d: 1.5, v: 6, m: 200, n: 8, c: 0x47525c, r: 170, heal: 24 },
  bollard: { w: .24, h: .9, d: .24, v: 10, m: 60, n: 2, c: 0x3f474e, r: 80, heal: 24 }, table: { w: .9, h: .78, d: .9, v: 3, m: 14, n: 4, c: 0xe9e3d6, r: 90, heal: 12 },
  umb: { w: .12, h: 2.4, d: .12, v: 3, m: 16, n: 4, c: 0xe2574c, r: 130, heal: 12 }, crate: { w: 1, h: 1, d: 1, v: 3, m: 25, n: 6, c: 0xb98a54, r: 110, heal: 24 },
  pot: { w: 1, h: .7, d: 1, v: 5, m: 70, n: 5, c: 0xb9a48c, r: 90, heal: 24 }, post: { w: .5, h: 1.2, d: .5, v: 5, m: 40, n: 3, c: 0x2f6fb0, r: 80, heal: 24 },
  cam: { w: .3, h: .3, d: .5, v: 3, m: 4, n: 2, c: 0xe8ecee, r: 70, heal: 60 }, barrel: { w: .7, h: 1, d: .7, v: 4, m: 30, n: 3, c: 0x2e79a8, r: 110, heal: 48 },
};
const V = (c, a, b, w, s, n) => ({ v: 1, c, a, b, w, s, n }), H = (c, a, b, w, s, n) => ({ v: 0, c, a, b, w, s, n });
export const LINES = [
  V(30, 30, 610, 10, 3, 'Западная'), V(30, 850, 1170, 10, 3, 'Западная'), V(130, 260, 610, 6, 2, 'Гончарная'), V(220, 30, 1170, 12, 3, 'Трамвайная'), V(330, 260, 610, 6, 2, 'Соборная'),
  V(410, 850, 1170, 8, 3, 'Школьная'), V(440, 260, 610, 10, 3, 'Рубежная'), V(520, 260, 610, 10, 3, 'Биржевая'), V(600, 30, 1170, 14, 5, 'Главный проспект'), V(690, 260, 610, 10, 3, 'Банковская'),
  V(780, 260, 610, 10, 3, 'Стеклянная'), V(800, 850, 1170, 10, 2, 'Цеховая'), V(860, 30, 610, 10, 3, 'Садовая'), V(980, 30, 1170, 12, 3, 'Грузовая'), V(1170, 30, 610, 10, 3, 'Восточная'), V(1170, 850, 1170, 10, 3, 'Восточная'),
  H(30, 30, 1170, 8, 2, 'Верхняя'), H(145, 30, 1170, 8, 2, 'Сосновая'), H(260, 30, 1170, 10, 2, 'Подгорная'), H(350, 30, 860, 6, 2, 'Ремесленная'), H(440, 30, 1170, 12, 3, 'Северная Кольцевая'),
  H(525, 30, 860, 6, 2, 'Фонтанная'), H(610, 30, 1170, 10, 3, 'Речная'), H(850, 30, 1170, 10, 3, 'Причальная'), H(960, 30, 1170, 12, 3, 'Южная Кольцевая'), H(1065, 30, 1170, 8, 3, 'Тополиная'), H(1170, 30, 1170, 10, 3, 'Окружная')];
const SHOPS = ['ХЛЕБ', 'КОФЕ', 'КНИГИ', 'ЦВЕТЫ', 'АПТЕКА', 'СЫР', 'ОБУВЬ', 'ЧАЙ', 'ПЕКАРНЯ', 'ОПТИКА', 'РАМЕН', 'ВЕЛО', 'ПЛАСТИНКИ', 'БАР', 'ПРОДУКТЫ', 'ЮВЕЛИР', 'ИГРУШКИ', 'РЫБА'];
const OLD = [0xc9785a, 0xd9a066, 0xe3c9a0, 0xc58f85, 0xa9b79a, 0x9db4bd, 0xd8b7a0, 0xb5654d, 0xe6d8bd, 0xcf9a5e, 0xbfa7a0, 0xa7aeb8], PANEL = [0xe4ddd0, 0xd5dbdc, 0xe7d3bd, 0xc9d6d0, 0xdfcfc4], HOUSE = [0xf0e6d2, 0xd9c3a5, 0xc7d2cf, 0xe5cdb8, 0xb9c4ba, 0xd6b9a0];
const SX = 1400, OFF = 100, GC = 8, GN = SX / GC, TN = 281;

export class City {
  constructor(seed = 7) {
    this.seed = seed; const r = this.r = rng(seed); this.cap = 80000; this.n = 0;
    this.b = new Float32Array(this.cap * 6); this.f = new Uint8Array(this.cap); this.ref = new Int32Array(this.cap).fill(-1); this.stamp = new Int32Array(this.cap); this.st = 1;
    this.cells = Array.from({ length: GN * GN }, () => []); this.boxes = []; this.prisms = []; this.props = []; this.rails = []; this.wedges = []; this.doors = []; this.blds = []; this.lots = []; this.spots = []; this.out = [];
    this.T = new Uint8Array(SIZE * SIZE); this.A = new Uint8Array(SIZE * SIZE); this.W = new Uint8Array(SIZE * SIZE);
    this.hgt = new Float32Array(TN * TN); for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) this.hgt[j * TN + i] = this.relief(i * 5 - OFF, j * 5 - OFF);
    this.graph(); this.raster(); this.old(r); this.meridian(r); this.river(r); this.south(r); this.foundry(r); this.hills(r); this.street(r); this.metro(r); this.addresses();
  }
  // ---------- рельеф ----------
  relief(x, z) {
    if (z > 660 && z < 790) return 0;
    const n = smooth((248 - z) / 175), val = 1 - Math.exp(-(((x - 600) / 105) ** 2)), nn = 27 * n * (.1 + .9 * val) * (.86 + .14 * Math.sin(x / 61) * Math.cos(z / 47 + 1));
    const ee = 22 * smooth((x - 886) / 130) * smooth((590 - z) / 120) * (.88 + .12 * Math.sin(z / 40)); let h = 32 * (1 - (1 - nn / 32) * (1 - ee / 32));
    const q = Math.hypot((x - 1076) / 66, (z - 350) / 60); if (q < 1) { const d = smooth((1 - q) / .62); h -= 17 * (Math.floor(d * 4) / 4 * .55 + d * .45); }
    const e = Math.max(-x, x - SIZE, -z, z - SIZE); if (e > 0) h += (30 + 10 * Math.sin(x / 70) * Math.cos(z / 53)) * smooth((e - 6) / 80);
    return h;
  }
  ground(x, z) {
    if (z > RZ0 && z < RZ1) return BED;
    const gx = clamp((x + OFF) / 5, 0, TN - 1.001), gz = clamp((z + OFF) / 5, 0, TN - 1.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, h = this.hgt, k = j * TN + i;
    return u + v < 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + TN] - h[k]) * v : h[k + TN + 1] + (h[k + TN] - h[k + TN + 1]) * (1 - u) + (h[k + 1] - h[k + TN + 1]) * (1 - v);
  }
  type(x, z) { return x >= 0 && z >= 0 && x < SIZE && z < SIZE ? this.T[(z | 0) * SIZE + (x | 0)] : 7; }
  // ---------- коллайдеры ----------
  col(x0, y0, z0, x1, y1, z1, fl = 3, ref = -1) {
    const i = this.n++; if (i >= this.cap) throw Error('мало места для коллайдеров'); this.b.set([x0, y0, z0, x1, y1, z1], i * 6); this.f[i] = fl; this.ref[i] = ref;
    const a = clamp((x0 + OFF) / GC | 0, 0, GN - 1), b = clamp((x1 + OFF) / GC | 0, 0, GN - 1), c = clamp((z0 + OFF) / GC | 0, 0, GN - 1), d = clamp((z1 + OFF) / GC | 0, 0, GN - 1);
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) this.cells[z * GN + x].push(i); return i;
  }
  box(x0, y0, z0, x1, y1, z1, c = 0xcccccc, o = {}) {
    if (!o.ghost) o.id = this.col(x0, y0, z0, x1, y1, z1, o.f ?? 3); this.boxes.push({ x0, y0, z0, x1, y1, z1, c, s: o.s || 0, sd: o.sd || 0, by: o.by ?? y0, d: o.d || 0, rc: o.rc ?? c, nt: o.nt, gf: o.gf || 3.4, fh: o.fh || 3.2 }); return o.id;
  }
  near(x0, z0, x1, z1) { // список живых коллайдеров в прямоугольнике
    const o = this.out, s = ++this.st, st = this.stamp, B = this.b, f = this.f; o.length = 0;
    const a = clamp((x0 + OFF) / GC | 0, 0, GN - 1), b = clamp((x1 + OFF) / GC | 0, 0, GN - 1), c = clamp((z0 + OFF) / GC | 0, 0, GN - 1), d = clamp((z1 + OFF) / GC | 0, 0, GN - 1);
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) { const l = this.cells[z * GN + x]; for (let q = 0; q < l.length; q++) { const i = l[q]; if (st[i] !== s) { st[i] = s; if (f[i] & 1) { const k = i * 6; if (B[k] < x1 && B[k + 3] > x0 && B[k + 2] < z1 && B[k + 5] > z0) o.push(i); } } } }
    return o;
  }
  wedgeY(x, z, y) { let h = -1e9; for (const w of this.wedges) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1) { const t = w.ax ? (z - w.z0) / (w.z1 - w.z0) : (x - w.x0) / (w.x1 - w.x0), q = lerp(w.ya, w.yb, t); if (q <= y && q > h) h = q; } return h; }
  floor(x, z, y, rad = .25) { // верх опоры не выше y
    let h = this.ground(x, z); if (h > y) h = Math.max(h, -1e9); this.fid = -1; const w = this.wedgeY(x, z, y); if (w > h) h = w; const B = this.b;
    for (const i of this.near(x - rad, z - rad, x + rad, z + rad)) { const t = B[i * 6 + 4]; if (t <= y && t > h) { h = t; this.fid = i; } } return h;
  }
  free(x, y, z, r = .05, y1 = y) { const B = this.b; for (const i of this.near(x - r, z - r, x + r, z + r)) if (B[i * 6 + 1] < y1 + r && B[i * 6 + 4] > y - r) return false; return true; }
  ray(ox, oy, oz, dx, dy, dz, max, skipGlass) { // луч по сетке, d нормирован
    const s = ++this.st, st = this.stamp, B = this.b, f = this.f; let x = Math.floor((ox + OFF) / GC), z = Math.floor((oz + OFF) / GC), best = max, hit = -1, ax = 0; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let tx = ((x + (dx > 0)) * GC - OFF - ox) * ix, tz = ((z + (dz > 0)) * GC - OFF - oz) * iz, t = 0; const ddx = Math.abs(GC * ix), ddz = Math.abs(GC * iz);
    while (t <= best) {
      if (x >= 0 && z >= 0 && x < GN && z < GN) { const l = this.cells[z * GN + x]; for (let q = 0; q < l.length; q++) { const i = l[q]; if (st[i] === s || !(f[i] & 1) || (skipGlass && f[i] & 24)) continue; st[i] = s; const k = i * 6;
        const a = (B[k] - ox) * ix, b = (B[k + 3] - ox) * ix, c = (B[k + 1] - oy) * iy, d = (B[k + 4] - oy) * iy, e = (B[k + 2] - oz) * iz, g = (B[k + 5] - oz) * iz;
        const mx = Math.min(a, b), my = Math.min(c, d), mz = Math.min(e, g), n = Math.max(mx, my, mz), m = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, g)); if (n <= m && n > 0 && n < best) { best = n; hit = i; ax = n === mx ? 0 : n === my ? 1 : 2; } } }
      if (tx < tz) { t = tx; tx += ddx; x += sx; } else { t = tz; tz += ddz; z += sz; }
    }
    return { t: best, id: hit, nx: hit >= 0 && ax === 0 ? -sx : 0, ny: hit >= 0 && ax === 1 ? (dy > 0 ? -1 : 1) : 0, nz: hit >= 0 && ax === 2 ? -sz : 0 };
  }
  // ---------- дороги ----------
  hc(v, c, p) { for (const l of LINES) if (l.v === v && l.c === c && p >= l.a && p <= l.b) return l.w / 2 + l.s; return 0; }
  graph() {
    const V = LINES.filter(l => l.v), Hh = LINES.filter(l => !l.v); this.nodes = []; this.edges = [];
    for (const v of V) for (const h of Hh) if (v.c >= h.a && v.c <= h.b && h.c >= v.a && h.c <= v.b) this.nodes.push({ i: this.nodes.length, x: v.c, z: h.c, v, h, e: [null, null, null, null], ph: hash(v.c, h.c) * 24, light: v.w + h.w >= 16, ok: true });
    for (const l of LINES) { const s = this.nodes.filter(n => n.v === l || n.h === l).sort((a, b) => l.v ? a.z - b.z : a.x - b.x); for (let i = 0; i + 1 < s.length; i++) { const a = s[i], b = s[i + 1], e = { l, a, b, len: l.v ? b.z - a.z : b.x - a.x }; this.edges.push(e); a.e[l.v ? 0 : 1] = e; b.e[l.v ? 2 : 3] = e; } } // 0:+z 1:+x 2:-z 3:-x
  }
  fill(t, x0, z0, x1, z1) { for (let z = Math.max(0, Math.round(z0)); z < Math.min(SIZE, Math.round(z1)); z++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(SIZE, Math.round(x1)); x++) { const k = z * SIZE + x; this.T[k] = t; this.A[k] = 0; } }
  raster() {
    const T = this.T, A = this.A, W = this.W; for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) { const d = districtAt(x, z), k = z * SIZE + x; T[k] = z >= RZ0 && z < RZ1 ? 8 : d === 5 ? 7 : d === 4 ? 6 : d === 0 ? 3 : d === 2 ? 5 : d === 1 ? 9 : 2; }
    for (const l of LINES) { const o = l.w / 2 + l.s, a = l.a - o, b = l.b + o; l.v ? this.fill(1, l.c - o, a, l.c + o, b) : this.fill(1, a, l.c - o, b, l.c + o); }
    for (const l of LINES) for (let p = l.a - l.w / 2; p < l.b + l.w / 2; p++) for (let q = -l.w / 2; q < l.w / 2; q++) { const x = l.v ? l.c + q : p, z = l.v ? p : l.c + q; if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) continue; const k = z * SIZE + x; T[k] = 0; A[k] = (l.v ? 1 : 2) << 6 | q + 32; W[k] = l.w; }
    for (const n of this.nodes) { const a = n.v.w / 2, b = n.h.w / 2; this.fill(0, n.x - a, n.z - b, n.x + a, n.z + b); for (let z = n.z - b; z < n.z + b; z++) for (let x = n.x - a; x < n.x + a; x++) A[z * SIZE + x] = 3 << 6;
      for (let d = 1; d <= 3; d++) { for (let x = n.x - a; x < n.x + a; x++) for (const [e, z] of [[n.e[0], n.z + b + d - 1], [n.e[2], n.z - b - d]]) if (e) W[z * SIZE + x] |= 128; for (let z = n.z - b; z < n.z + b; z++) for (const [e, x] of [[n.e[1], n.x + a + d - 1], [n.e[3], n.x - a - d]]) if (e) W[z * SIZE + x] |= 128; } }
    this.fill(8, 0, RZ0, SIZE, RZ1);
  }
  light(n, v, t) { if (!n.light || !n.ok) return 1; const p = (t + n.ph) % 24; return v ? (p < 10 ? 1 : p < 12 ? .5 : 0) : (p >= 12 && p < 22 ? 1 : p >= 22 ? .5 : 0); }
  // ---------- строительные помощники ----------
  wb(q, sd, u0, u1, d0, d1, y0, y1, c, o) { // коробка на фасаде: u вдоль стены, d наружу
    return sd === 0 ? this.box(q.x0 + u0, y0, q.z1 + d0, q.x0 + u1, y1, q.z1 + d1, c, o) : sd === 1 ? this.box(q.x0 + u0, y0, q.z0 - d1, q.x0 + u1, y1, q.z0 - d0, c, o)
      : sd === 2 ? this.box(q.x1 + d0, y0, q.z0 + u0, q.x1 + d1, y1, q.z0 + u1, c, o) : this.box(q.x0 - d1, y0, q.z0 + u0, q.x0 - d0, y1, q.z0 + u1, c, o);
  }
  wp(q, sd, u, d) { return sd === 0 ? [q.x0 + u, q.z1 + d, 0] : sd === 1 ? [q.x0 + u, q.z0 - d, Math.PI] : sd === 2 ? [q.x1 + d, q.z0 + u, Math.PI / 2] : [q.x0 - d, q.z0 + u, -Math.PI / 2]; }
  prop(t, x, y, z, a = 0, o = {}) {
    const p = PT[t], i = this.props.length, w = o.w || p.w, h = o.h || p.h, d = o.d || p.d, s = Math.abs(Math.sin(a)) > .7, hx = (s ? d : w) / 2, hz = (s ? w : d) / 2;
    const q = { t, x, y, z, a, w, h, d, sx: w / p.w, sy: h / p.h, sz: d / p.d, c: o.c ?? p.c, up: true, at: 0, i, tx: o.tx, node: o.node, own: o.own };
    q.col = this.col(x - hx, y, z - hz, x + hx, y + h, z + hz, (p.soft && t !== 'awning' ? 16 : p.glass ? 9 : 3) | 4, i); this.props.push(q); return q;
  }
  pipe(q, sd, u, y0, y1) { const [x, z] = this.wp(q, sd, u, .1); this.box(x - .07, y0, z - .07, x + .07, y1, z + .07, 0x7d8488, { ghost: 1, d: 1, nt: 1 }); this.spots.push({ k: 'pipe', x, z, y0, y1, nx: sd === 2 ? 1 : sd === 3 ? -1 : 0, nz: sd === 0 ? 1 : sd === 1 ? -1 : 0 }); }
  building(x0, z0, x1, z1, fl, o = {}) {
    const r = this.r, g = o.y ?? Math.min(this.ground(x0, z0), this.ground(x1, z0), this.ground(x0, z1), this.ground(x1, z1)), gt = Math.max(this.ground(x0, z0), this.ground(x1, z0), this.ground(x0, z1), this.ground(x1, z1));
    const gf = o.gf || 3.4, fh = o.fh || 3.2, h = gt + gf + (fl - 1) * fh + (o.top ?? .4), q = { x0, z0, x1, z1, y: gt, h, fl, st: o.s, c: o.c, door: null, i: this.blds.length, d: districtAt((x0 + x1) / 2, (z0 + z1) / 2) }, S = o.s, sd = this.blds.length + 1, B = { s: S, sd, by: gt, rc: o.rc ?? 0x8f8d88, gf, fh }; this.blds.push(q);
    const sh = o.shops || [];
    if (!sh.length) this.box(x0, g - 1, z0, x1, h, z1, o.c, B); else {
      this.box(x0, gt + gf - .1, z0, x1, h, z1, o.c, B); let a = [x0, z0, x1, z1]; const D = 5; for (const s of sh) { if (s.sd === 0) a[3] = z1 - D; if (s.sd === 1) a[1] = z0 + D; if (s.sd === 2) a[2] = x1 - D; if (s.sd === 3) a[0] = x0 + D; }
      this.box(a[0], g - 1, a[1], a[2], gt + gf - .1, a[3], o.c, { ...B, s: S === 2 || S === 4 ? 4 : 1 });
      for (const s of sh) { const L = s.sd < 2 ? x1 - x0 : z1 - z0, u0 = Math.max(.5, s.u0 ?? .5), u1 = Math.min(L - .5, s.u1 ?? L - .5); this.shop(q, s.sd, u0, u1, L, D, gt, gf, o, sd, s.n); }
      const c = sh.map(s => s.sd); if (c.includes(0) && !c.includes(2) && c.length === 2) { }
    }
    const bc = o.bc ?? 0xe8e2d6, e = o.be ?? .16, step = o.step || 1;
    for (let k = 1; k < fl; k += step) { const y = gt + gf + (k - 1) * fh, wide = o.tech && k % 8 === 0; this.box(x0 - (wide ? .8 : e), y - .12, z0 - (wide ? .8 : e), x1 + (wide ? .8 : e), y + .1, z1 + (wide ? .8 : e), wide ? 0x9aa3a8 : bc, { d: 0, nt: 1 }); }
    if (gf > 3.6 && S !== 5) for (let k = 0; k < 4; k++) if (!sh.some(s => s.sd === k)) this.wb(q, k, 0, k < 2 ? x1 - x0 : z1 - z0, 0, e, gt + 2.75, gt + 2.92, bc, { nt: 1 });
    const w = .28, P = o.par ?? .75; this.box(x0 - e * 1.6, h - .3, z0 - e * 1.6, x1 + e * 1.6, h, z1 + e * 1.6, bc, { rc: o.rc ?? 0x8f8d88 });
    if (P) for (const [a, b, c, d] of [[x0 - e, z0 - e, x1 + e, z0 - e + w], [x0 - e, z1 + e - w, x1 + e, z1 + e], [x0 - e, z0 - e + w, x0 - e + w, z1 + e - w], [x1 + e - w, z0 - e + w, x1 + e, z1 + e - w]]) this.box(a, h, b, c, h + P, d, bc, { nt: 0 });
    if (o.roof !== 0) { const cx = lerp(x0, x1, r.r(.35, .65)), cz = lerp(z0, z1, r.r(.35, .65)); if (x1 - x0 > 9 && z1 - z0 > 9) { this.box(cx - 1.6, h, cz - 1.4, cx + 1.6, h + 2.5, cz + 1.4, o.c, { s: 0, rc: 0x77736c }); this.box(cx - .5, h, cz + 1.4, cx + .5, h + 2.05, cz + 1.46, 0x5a4b3d, { ghost: 1 }); q.roof = [cx, h, cz + 2.4]; }
      const A = (x1 - x0) * (z1 - z0); for (let k = 0; k < Math.min(7, A / 90); k++) { const x = r.r(x0 + 1.8, x1 - 1.8), z = r.r(z0 + 1.8, z1 - 1.8), a = r.r(.5, 1.1), b = r.r(.5, 1.1), t = r.r(.6, 1.5); if (Math.abs(x - cx) < 3.4 && Math.abs(z - cz) < 4.2) continue; this.box(x - a, h, z - b, x + a, h + t, z + b, r.pick([0xb9bdbd, 0x9ca3a5, 0xc9c4b8, 0x8c9296]), { d: 1, s: 10 }); }
      if (r.p(.35)) { const x = r.r(x0 + 1.5, x1 - 1.5), z = r.r(z0 + 1.5, z1 - 1.5); this.box(x - .05, h, z - .05, x + .05, h + r.r(3, 6), z + .05, 0x6c7276, { d: 1, ghost: 1 }); this.box(x - .6, h + 2.6, z - .03, x + .6, h + 2.66, z + .03, 0x6c7276, { d: 1, ghost: 1 }); } }
    return q;
  }
  shop(q, sd, u0, u1, L, D, y, gf, o, seed, name) {
    const r = this.r, t = y + gf - .1, top = y + 2.8, warm = r.pick([0xf1dcb8, 0xe8d0bd, 0xd9e2da, 0xefe3cf, 0xd6d9e4]);
    if (u0 > 0) this.wb(q, sd, 0, u0, -D, 0, y - 1, t, o.c, { s: 0 }); if (u1 < L) this.wb(q, sd, u1, L, -D, 0, y - 1, t, o.c, { s: 0 });
    this.wb(q, sd, u0, u1, -.25, 0, top, t, o.c); const door = r.p(.5) ? u0 + .3 : u1 - 1.8, dw = 1.5; this.wb(q, sd, u0, u1, -D, -D + .08, y, t, warm, { s: 7 }); this.wb(q, sd, u0, u0 + .08, -D, -.25, y, t, warm, { s: 7 }); this.wb(q, sd, u1 - .08, u1, -D, -.25, y, t, warm, { s: 7 });
    const seg = (a, b) => { if (b - a < .6) return; const n = Math.max(1, Math.round((b - a) / 3)), w = (b - a) / n; for (let i = 0; i < n; i++) { const [x, z, an] = this.wp(q, sd, a + (i + .5) * w, -.12); this.prop('glass', x, y + .05, z, an, { w: w - .08, h: 2.7 }); this.wb(q, sd, a + i * w - .05, a + i * w + .05, -.2, -.02, y, top, 0x3b3f43, { d: 1 }); } }; seg(u0, door); seg(door + dw, u1);
    this.wb(q, sd, door - .06, door, -.22, 0, y, top, 0x3b3f43); this.wb(q, sd, door + dw, door + dw + .06, -.22, 0, y, top, 0x3b3f43);
    const mid = (u0 + u1) / 2, cu = clamp(mid, u0 + 1.6, u1 - 1.6); this.wb(q, sd, cu - 1.4, cu + 1.4, -D + 1.1, -D + 1.8, y, y + 1.05, 0x8c5f3c, { s: 12 });
    for (let u = u0 + .6; u < u1 - 1.8; u += 2.3) this.wb(q, sd, u, u + 1.7, -D + .1, -D + .55, y, y + 2.1, r.pick([0xc97b4a, 0x6a8f9a, 0xb8574c, 0x7f9a5a, 0xd6b25e]), { s: 14, sd: r.i(1, 99) });
    const nm = name || r.pick(SHOPS), [sx, sz, sa] = this.wp(q, sd, mid, .14), col = r.pick([0xb8372c, 0x1f6f78, 0x2d5fa8, 0xd98a1f, 0x3d7d49, 0x7a3b6d, 0x22282d]); this.prop('sign', sx, y + 2.62, sz, sa, { w: Math.min(u1 - u0 - .6, Math.max(2, nm.length * .42 + .7)), h: .72, c: col, tx: nm });
    if (o.aw !== 0 && r.p(.7)) { const [x, z, a] = this.wp(q, sd, mid, .75); this.prop('awning', x, y + 2.42, z, a, { w: u1 - u0 - .2, c: r.pick([0xd9594a, 0xe8b04a, 0x4f9a8f, 0x5b7fb5, 0xdadfd2]) }); }
    const [dx, dz] = this.wp(q, sd, door + dw / 2, -D + 2.6); this.spots.push({ k: 'shop', n: nm, x: dx, y, z: dz, q: q.i }); if (nm === 'АПТЕКА') q.pharm = 1;
  }
  door(q, sd, u) { const [x, z] = this.wp(q, sd, u, .9), y = q.y; this.wb(q, sd, u - .7, u + .7, 0, .06, y, y + 2.3, 0x4d3a2c, { ghost: 1, s: 12, d: 1 }); this.wb(q, sd, u - 1, u + 1, 0, 1, y + 2.5, y + 2.66, 0x6b7074, { d: 1 }); q.door = { x, y, z }; if (q.roof) this.doors.push({ x, y, z, to: q.roof, q: q.i }); }
  balc(q, sd, u, y, c) { this.wb(q, sd, u - 1.3, u + 1.3, 0, 1.15, y - .08, y + .1, 0xd9d4c9, { d: 0, nt: 1 }); this.wb(q, sd, u - 1.3, u + 1.3, 1.05, 1.15, y + .1, y + 1.02, c, { d: 1 }); this.wb(q, sd, u - 1.3, u - 1.22, 0, 1.05, y + .1, y + 1.02, c, { d: 1 }); this.wb(q, sd, u + 1.22, u + 1.3, 0, 1.05, y + .1, y + 1.02, c, { d: 1 }); }
  hang(q, sd, u, y, t = 'ac') { const [x, z, a] = this.wp(q, sd, u, .27); this.prop(t, x, y, z, a); }
  // ---------- Старые Кварталы ----------
  old(r) {
    const X = [30, 130, 220, 330, 440], Z = [260, 350, 440, 525, 610]; this.oldRoofs = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const mz = (Z[j] + Z[j + 1]) / 2, mx = (X[i] + X[i + 1]) / 2, x0 = X[i] + this.hc(1, X[i], mz), x1 = X[i + 1] - this.hc(1, X[i + 1], mz), z0 = Z[j] + this.hc(0, Z[j], mx), z1 = Z[j + 1] - this.hc(0, Z[j + 1], mx);
      const sq = i === 1 && j === 1; if (sq) { this.square(r, x0, z0, x1, z1); continue; }
      const nx = 3, nz = 3, cw = [], rw = []; let a = x0; for (let k = 0; k < nx; k++) { const w = (x1 - x0 - 10) / nx + (k === 1 ? -2 : 1); cw.push([a, a + w]); a += w + 5; } a = z0; for (let k = 0; k < nz; k++) { const w = (z1 - z0 - 9.4) / nz + (k === 1 ? -1 : .5); rw.push([a, a + w]); a += w + 4.7; }
      cw[2][1] = x1; rw[2][1] = z1; const base = r.i(3, 5), bl = [];
      for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) {
        const c = r.pick(OLD), fl = clamp(base + r.i(-1, 1), 3, 6); if (p === 1 && q === 1) { this.yard(r, cw[1][0], rw[1][0], cw[1][1], rw[1][1]); continue; }
        const sides = []; if (p === 0) sides.push(3); if (p === 2) sides.push(2); if (q === 0) sides.push(1); if (q === 2) sides.push(0);
        const corner = sides.length === 2, L = s => s < 2 ? cw[p][1] - cw[p][0] : rw[q][1] - rw[q][0], ms = corner ? r.pick(sides) : sides[0], shops = r.p(.72) ? [{ sd: ms, u0: 1, u1: Math.min(L(ms) - 4, r.r(9, 14)) }] : [];
        const b = this.building(cw[p][0], rw[q][0], cw[p][1], rw[q][1], fl, { s: 1, c, bc: r.pick([0xefe7d8, 0xe2d3bd, 0xd8d6d0]), rc: r.pick([0xa8573d, 0x8f8479, 0x9a5a45, 0x7f7b76]), shops, par: r.pick([.5, .8, 1]) }); bl.push(b); this.oldRoofs.push(b);
        this.door(b, ms, shops.length ? L(ms) - 1.9 : L(ms) / 2);
        for (let s = 0; s < 4; s++) { const l = L(s), street = sides.includes(s); for (let f = 1; f < fl; f++) { const y = b.y + 3.4 + (f - 1) * 3.2; for (let u = 2.6; u < l - 2; u += 5.2) if (r.p(street ? .3 : .16)) this.balc(b, s, u, y, r.pick([0x3f474c, 0x6a5444, 0xd9d4c9])); else if (r.p(.13)) this.hang(b, s, u + 1.6, y + .9); } if (r.p(.5)) this.pipe(b, s, r.p(.5) ? .4 : l - .4, b.y, b.h); }
        if (r.p(.14)) this.scaffold(b, ms, L(ms));
      }
    }
    // Тросы и гирлянды через улицы: крыши связаны в одну сеть
    const roofs = this.oldRoofs; for (let i = 0; i < roofs.length; i++) for (let j = i + 1; j < roofs.length; j++) {
      const a = roofs[i], b = roofs[j]; let lo, hi; const oz = [Math.max(a.z0, b.z0), Math.min(a.z1, b.z1)], ox = [Math.max(a.x0, b.x0), Math.min(a.x1, b.x1)];
      if (oz[1] - oz[0] > 4) { [lo, hi] = a.x1 < b.x0 ? [a, b] : [b, a]; const g = hi.x0 - lo.x1; if (g > 7 && g < 20 && r.p(.75)) this.cable(lo.x1 - .3, lo.h + .95, lerp(oz[0], oz[1], r.r(.3, .7)), hi.x0 + .3, hi.h + .95, null, r.p(.5)); }
      else if (ox[1] - ox[0] > 4) { [lo, hi] = a.z1 < b.z0 ? [a, b] : [b, a]; const g = hi.z0 - lo.z1; if (g > 7 && g < 20 && r.p(.75)) this.cable(lerp(ox[0], ox[1], r.r(.3, .7)), lo.h + .95, lo.z1 - .3, null, hi.h + .95, hi.z0 + .3, r.p(.5)); }
    }
  }
  cable(ax, ay, az, bx, by, bz, lamps) { if (bx === null) bx = ax; if (bz === null) bz = az; this.rails.push({ ax, ay, az, bx, by, bz, k: 'cable', lamps }); }
  scaffold(q, sd, L) { const n = Math.floor((L - 2) / 2.6), f = Math.min(q.fl - 1, 4); for (let k = 0; k < f; k++) { const y = q.y + 2.2 + k * 2.4; this.wb(q, sd, 1, 1 + n * 2.6, .35, 1.6, y - .06, y + .06, 0xb98f58, { s: 12 }); } for (let i = 0; i <= n; i++) for (const d of [.38, 1.55]) this.wb(q, sd, 1 + i * 2.6 - .05, 1 + i * 2.6 + .05, d - .05, d + .05, q.y, q.y + 2.2 + (f - 1) * 2.4 + 1.1, 0x8d979c, { d: 1, ghost: 1 }); for (let k = 0; k < f; k++) this.wb(q, sd, 1, 1 + n * 2.6, 1.52, 1.58, q.y + 3.2 + k * 2.4, q.y + 3.26 + k * 2.4, 0x8d979c, { d: 1 }); }
  yard(r, x0, z0, x1, z1) { this.fill(r.p(.5) ? 2 : 9, x0 + 1, z0 + 1, x1 - 1, z1 - 1); const x = (x0 + x1) / 2, z = (z0 + z1) / 2; this.prop('tree', x, 0, z, 0); this.prop('bench', x - 3, 0, z + 3, 0); this.prop('bench', x + 3, 0, z - 3, Math.PI); if (r.p(.6)) this.prop('table', x + 4, 0, z + 3); this.prop('bin', x - 5, 0, z - 4); if (r.p(.6)) this.lots.push({ x: x0 + 2.5, z, a: 0 }); }
  square(r, x0, z0, x1, z1) { // рынок
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; this.fill(3, x0, z0, x1, z1); this.box(cx - 6, 0, cz - 6, cx + 6, 9, cz + 6, 0xd9c3a0, { s: 1, sd: 990 }); this.box(cx - 6.5, 9, cz - 6.5, cx + 6.5, 9.4, cz + 6.5, 0xefe7d8); this.box(cx - 4, 9.4, cz - 4, cx + 4, 16, cz + 4, 0xd9c3a0, { s: 1, sd: 991 }); this.box(cx - 4.4, 16, cz - 4.4, cx + 4.4, 16.4, cz + 4.4, 0xefe7d8); this.box(cx - 2.6, 16.4, cz - 2.6, cx + 2.6, 24, cz + 2.6, 0xcbb08a, { s: 0 }); this.box(cx - 3, 24, cz - 3, cx + 3, 24.4, cz + 3, 0xefe7d8); for (let i = 0; i < 5; i++) { const w = 2.4 - i * .48; this.box(cx - w, 24.4 + i * 1.3, cz - w, cx + w, 25.7 + i * 1.3, cz + w, 0x4e8076); } for (let y = 19; y < 24; y += 2.4) this.box(cx - 2.8, y, cz - 2.8, cx + 2.8, y + .16, cz + 2.8, 0xefe7d8);
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, x = cx + Math.cos(a) * r.r(16, 28), z = cz + Math.sin(a) * r.r(15, 24); if (Math.abs(x - cx) < 10 && Math.abs(z - cz) < 10) continue; this.prop('stall', x, 0, z, r.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]), { c: r.pick([0xd9594a, 0xe8b04a, 0x4f9a8f, 0x5b7fb5, 0xd98ab0]) }); if (r.p(.6)) this.prop('crate', x + 2, 0, z + r.r(-1, 1), 0, { c: r.pick([0xb98a54, 0xa87442]) }); }
    for (const [a, b] of [[x0 + 3, z0 + 3], [x1 - 3, z0 + 3], [x0 + 3, z1 - 3], [x1 - 3, z1 - 3]]) this.prop('tree', a, 0, b); this.market = { x: cx, z: cz };
  }
  // ---------- Меридиан ----------
  tower(r, x0, z0, x1, z1, fl, o = {}) {
    const s = o.s ?? r.pick([2, 2, 4]), c = s === 2 ? r.pick([0x5f8496, 0x6f97a6, 0x4f7387, 0x7a9a9c, 0x86a3b5]) : r.pick([0xcdd2d2, 0xd8cfc0, 0xb5bec4]), L = x1 - x0, M = z1 - z0; let shops = [{ sd: 0, u0: 3, u1: L - 3, n: o.n }];
    const b = this.building(x0, z0, x1, z1, fl, { s, c, bc: s === 2 ? 0xaeb9be : 0xe9ebe8, be: .13, gf: 4.4, tech: 1, par: 1.1, rc: 0x7f858a, shops, aw: 0 }); this.door(b, 1, L / 2);
    if (s === 2) for (let sd = 0; sd < 4; sd++) { const l = sd < 2 ? L : M; for (let u = 6; u < l - 3; u += 6) this.wb(b, sd, u - .12, u + .12, 0, .22, b.y + 4.4, b.h, 0xc7d0d3, { d: 0, ghost: 1 }); } // рёбра
    if (fl > 24 && r.p(.8)) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; this.box(cx - 5, b.h, cz + 5.5 - 9, cx + 5, b.h + 5, cz - 1.5 - 3, c, { s: 10 }); b.crown = 1; this.box(cx - .25, b.h + 5, cz - 6, cx + .25, b.h + 5 + r.r(8, 18), cz - 5.5, 0xd7dbdc, { d: 0 }); }
    return b;
  }
  meridian(r) {
    const X = [440, 520, 600, 690, 780, 860], Z = [260, 350, 440, 525, 610], K = ['ad', 'one', 'park', 'twin', 'one', 'pod', 'twin', 'police', 'max', 'twin', 'twin', 'one', 'hq', 'hospital', 'twin', 'twin', 'twin', 'plaza', 'twin', 'garage'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const mz = (Z[j] + Z[j + 1]) / 2, mx = (X[i] + X[i + 1]) / 2, x0 = X[i] + this.hc(1, X[i], mz), x1 = X[i + 1] - this.hc(1, X[i + 1], mz), z0 = Z[j] + this.hc(0, Z[j], mx), z1 = Z[j + 1] - this.hc(0, Z[j + 1], mx), k = K[j * 5 + i], W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const deco = () => { for (let u = x0 + 4; u < x1 - 2; u += 9) { this.prop(r.p(.5) ? 'pot' : 'tree', u, 0, z0 + 2.4); if (r.p(.5)) this.prop('bench', u + 4, 0, z1 - 2, 0); } };
      if (k === 'one' || k === 'max' || k === 'hq') { const f = k === 'max' ? 48 : k === 'hq' ? 42 : r.i(22, 36), m = 7; this.tower(r, x0 + m, z0 + m + 2, x1 - m, z1 - m, f, { s: k === 'one' ? undefined : 2, n: k === 'hq' ? 'МЕРИДИАН' : 'ЛОББИ' }); deco(); }
      else if (k === 'twin') { const w = W / 2 - 5; this.tower(r, x0 + 2, z0 + 5, x0 + 2 + w, z1 - 6, r.i(12, 28)); this.tower(r, x1 - 2 - w, z0 + 5, x1 - 2, z1 - 6, r.i(14, 30)); this.prop('tree', cx, 0, z0 + 6); this.prop('tree', cx, 0, z1 - 5); this.prop('bench', cx, 0, cz); }
      else if (k === 'pod') { const p = this.building(x0 + 2, z0 + 2, x1 - 2, z1 - 3, 3, { s: 4, c: 0xd9d2c4, gf: 4.2, fh: 3.2, shops: [{ sd: 0, u0: 4, u1: 26, n: 'ГАЛЕРЕЯ' }, { sd: 2, u0: 4, u1: 30, n: 'РЕСТОРАН' }], roof: 0 }); this.door(p, 1, 10); this.tower(r, x0 + 12, z0 + 12, x1 - 14, z1 - 14, 30, { s: 2 }); }
      else if (k === 'park') { this.fill(2, x0 + 1, z0 + 1, x1 - 1, z1 - 1); this.fill(5, cx - 3, z0, cx + 3, z1); this.fill(5, x0, cz - 3, x1, cz + 3); this.fill(3, cx - 9, cz - 9, cx + 9, cz + 9); this.box(cx - 5, 0, cz - 5, cx + 5, .55, cz + 5, 0xb9b4a8); this.box(cx - 4.4, .55, cz - 4.4, cx + 4.4, .6, cz + 4.4, 0x5fb3c9, { ghost: 1, s: 15 }); this.box(cx - .9, 0, cz - .9, cx + .9, 2.2, cz + .9, 0xcfc8b8); this.fountain = { x: cx, y: 2.3, z: cz }; for (let i = 0; i < 26; i++) { const x = r.r(x0 + 3, x1 - 3), z = r.r(z0 + 3, z1 - 3); if ((Math.abs(x - cx) < 5 || Math.abs(z - cz) < 5) || Math.hypot(x - cx, z - cz) < 12) continue; this.prop(r.p(.75) ? 'tree' : 'bush', x, 0, z); } for (const s of [-1, 1]) for (const t of [-1, 1]) { this.prop('bench', cx + s * 7.6, 0, cz + t * 7.6, t > 0 ? 0 : Math.PI); this.prop('lamp', cx + s * 4, 0, cz + t * 14); } }
      else if (k === 'plaza') { this.fill(3, x0, z0, x1, z1); this.building(cx - 12, z0 + 5, cx + 12, z0 + 19, 2, { s: 4, c: 0xe2ded3, gf: 4, fh: 3.2, shops: [{ sd: 0, u0: 1, u1: 23, n: 'КОФЕЙНЯ' }] }); for (let i = 0; i < 8; i++) { const x = cx - 14 + (i % 4) * 9, z = cz + 6 + (i > 3 ? 9 : 0); this.prop('table', x, 0, z); this.prop('umb', x, 0, z + .9, 0, { c: r.pick([0xe2574c, 0xf0c14b, 0x3f9c93]) }); } for (let i = 0; i < 6; i++) this.box(x0 + 5 + i * 9, 0, z1 - 9 + (i % 2), x0 + 8 + i * 9, .5 + (i % 3) * .5, z1 - 6, 0xd4cec2); }
      else if (k === 'ad') { this.building(x0 + 2, z0 + 3, x1 - 2, cz - 3, 2, { s: 4, c: 0xdcd6ca, gf: 4.4, fh: 3.2, shops: [{ sd: 0, u0: 2, u1: 28, n: 'ТЕХНИКА' }, { sd: 1, u0: 30, u1: 54, n: 'МЕБЕЛЬ' }] }); const y = 42; for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) this.box(cx + a - .5, 0, cz + 14 + b - .5, cx + a + .5, y, cz + 14 + b + .5, 0x8a9398, { s: 10 }); for (let h = 3; h < y; h += 3) this.box(cx - 4.7, h, cz + 9.3, cx + 4.7, h + .18, cz + 18.7, 0x9aa3a8, { s: 10 }); this.box(cx - 7, 20, cz + 8.6, cx + 7, 38, cz + 9.1, 0xffffff, { s: 11, sd: 1 }); this.box(cx - 7, 20, cz + 18.9, cx + 7, 38, cz + 19.4, 0xffffff, { s: 11, sd: 2 }); this.box(cx + 4.8, 20, cz + 9.1, cx + 5.3, 38, cz + 18.9, 0xffffff, { s: 11, sd: 3 }); this.box(cx - 5, y, cz + 9, cx + 5, y + .5, cz + 19, 0xd0d5d6); this.adTower = [cx, cz + 14]; for (let u = x0 + 5; u < x1; u += 9) this.prop('tree', u, 0, z1 - 3); }
      else if (k === 'police') { const b = this.building(x0 + 4, z0 + 4, x1 - 4, z0 + 26, 3, { s: 4, c: 0xc9d3da, bc: 0x3f6f9f, gf: 4, shops: [{ sd: 0, u0: 20, u1: 40, n: 'ПОЛИЦИЯ' }], aw: 0 }); this.door(b, 0, 8); this.fill(6, x0, z0 + 32, x1, z1); this.police = [{ x: cx, z: z1 - 8 }]; for (let i = 0; i < 4; i++) this.lots.push({ x: x0 + 8 + i * 5, z: z0 + 38, a: 0, t: 'police' }); this.tower(r, x1 - 30, z1 - 26, x1 - 4, z1 - 4, 14); }
      else if (k === 'hospital') { const b = this.building(x0 + 3, z0 + 3, x1 - 3, z0 + 24, 6, { s: 4, c: 0xf1f3f1, bc: 0xc8463c, gf: 4, shops: [{ sd: 0, u0: 22, u1: 40, n: 'БОЛЬНИЦА' }], aw: 0 }); this.door(b, 0, 8); this.fill(6, x0, z0 + 30, x1, z1); this.hosp = [{ x: cx, z: z0 + 30 }]; for (let i = 0; i < 3; i++) this.lots.push({ x: x0 + 8 + i * 6, z: z0 + 38, a: 0, t: 'ambulance' }); for (let u = x0 + 4; u < x1; u += 8) this.prop('tree', u, 0, z1 - 3); }
      else if (k === 'garage') { // многоэтажный паркинг, открытые ярусы
        const a = x0 + 2, b = x1 - 2, c = z0 + 3, d = z1 - 3; for (let f = 1; f <= 5; f++) { const y = f * 3.1; this.box(a, y - .3, c, b, y, d, 0xc4c3bd, { rc: 0x8b8d8d }); for (const [p, q, s, t] of [[a, c, b, c + .25], [a, d - .25, b, d], [a, c, a + .25, d], [b - .25, c, b, d]]) this.box(p, y, q, s, y + 1, t, 0xd6d3ca); if (f < 5) for (let i = 0; i < 4; i++) if (r.p(.7)) this.lots.push({ x: a + 6 + i * 9, z: d - 5, y, a: Math.PI }); } for (let x = a + 1; x < b; x += (b - a - 2) / 4 - .01) for (let z = c + 1; z < d; z += (d - c - 2) / 3 - .01) this.box(x - .35, 0, z - .35, x + .35, 15.2, z + .35, 0xb8b7b0); this.fill(6, x0, z0, x1, z1); this.garage = { x0: a, z0: c, x1: b, z1: d }; }
    }
  }
  // ---------- Набережная, река, мосты ----------
  river(r) {
    const st = 0xb7aea1, dk = 0x8f877b; this.box(-100, BED - 1, 676, 1300, 0, RZ0, st, { s: 13, rc: 0xa9a196 }); this.box(-100, BED - 1, RZ1, 1300, 0, 774, st, { s: 13, rc: 0xa9a196 });
    this.box(-100, -2.5, RZ0, 1300, -2.25, RZ0 + .9, dk, { nt: 1 }); this.box(-100, -2.5, RZ1 - .9, 1300, -2.25, RZ1, dk, { nt: 1 });
    const br = [[220, 9], [400, 3], [600, 13], [980, 9]]; this.bridges = br;
    for (const [x, h] of br) { const a = RZ0 - 1, b = RZ1 + 1; this.box(x - h, -1.1, a, x + h, 0, b, 0xb0aca4, { rc: h < 4 ? 0xa57c50 : 0x6b6f72, s: 16 }); for (const z of h < 4 ? [725] : [702, 748]) this.box(x - h * .8, BED, z - 1.6, x + h * .8, -1.1, z + 1.6, 0x9d978c, { s: 13 }); for (const s of [-1, 1]) { this.box(x + s * h - (s > 0 ? .25 : 0), 0, a, x + s * h + (s > 0 ? 0 : .25), 1.02, b, 0x5a666c, { s: 10 }); this.rails.push({ ax: x + s * (h - .12), ay: 1.02, az: a, bx: x + s * (h - .12), by: 1.02, bz: b, k: 'rail' }); }
      if (h >= 9 || h < 4) { const H = h < 4 ? 13 : 19, z0 = h < 4 ? 712 : 706, z1 = h < 4 ? 738 : 744; for (const s of [-1, 1]) { const px = x + s * (h + .5); for (const z of [z0, z1]) this.box(px - .5, BED, z - .7, px + .5, H, z + .7, h < 4 ? 0xe4ded0 : 0x6f8a93, { s: 0 }); for (const [z, e] of [[z0, a - 4], [z1, b + 4]]) this.rails.push({ ax: px, ay: H, az: z, bx: px, by: 1, bz: e, k: 'cable', thick: 1 }); this.rails.push({ ax: px, ay: H, az: z0, bx: px, by: H, bz: z1, k: 'cable', thick: 1 }); } for (const z of [z0, z1]) this.box(x - h - 1, H - 1.2, z - .5, x + h + 1, H, z + .5, h < 4 ? 0xe4ded0 : 0x6f8a93); } }
    const rail = (x0, x1, z) => { for (let x = x0; x < x1 - 2.9; x += 3) this.prop('fence', x + 1.5, 0, z, 0, { c: 0x4b585f }); this.rails.push({ ax: x0, ay: 1.08, az: z, bx: x1, by: 1.08, bz: z, k: 'rail' }); };
    for (const [a, b] of [[38, 209], [231, 396], [404, 586], [614, 969], [991, 1162]]) { rail(a, b, 678.4); if (a < 620) rail(a, Math.min(b, 586), 771.6); for (let x = a + 8; x < b - 4; x += 15) { this.prop('tree', x, 0, 664); this.prop('bench', x + 5, 0, 674, 0); if (x < 580) { this.prop('tree', x + 4, 0, 786); this.prop('bench', x + 9, 0, 777, Math.PI); } if ((x / 15 | 0) % 2) this.prop('lamp', x + 7, 0, 670); if (r.p(.3)) this.prop('kiosk', x + 7, 0, 660, 0, { c: r.pick([0x3d8f86, 0xd9803a, 0xb8574c, 0x4a78b0]), tx: r.pick(['КОФЕ', 'МОРОЖЕНОЕ', 'ПОНЧИКИ', 'ПРЕССА', 'ШАУРМА']) }); if (r.p(.35)) this.prop('stall', x + 2, 0, 654, 0, { c: r.pick([0xe8b04a, 0x4f9a8f, 0xd98ab0]) }); } }
    for (let i = 0; i < 20; i++) { const x = 48 + i * 56 + r.r(-3, 3), w = r.r(16, 26); if ([220, 600, 980].some(b => x < b + 16 && x + w > b - 16)) continue; const f = r.i(2, 5), n = this.building(x, 619, x + w, 640, f, { s: r.pick([1, 4, 1]), c: r.pick(OLD), shops: [{ sd: 0, u0: 1, u1: w - 4 }], rc: 0x8f8479 }); this.door(n, 1, w / 2); for (let u = 3; u < w - 2; u += 5) for (let k = 1; k < f; k++) if (r.p(.4)) this.balc(n, 0, u, n.y + 3.4 + (k - 1) * 3.2, 0x3f474c); }
    for (let i = 0; i < 9; i++) { const x = 46 + i * 60, w = r.r(20, 34); if ([220, 400].some(b => x < b + 14 && x + w > b - 14) || x + w > 580) continue; const f = r.i(1, 3), n = this.building(x, 806, x + w, 832, f, { s: 4, c: r.pick([0xe8ddc8, 0xcfd9d6, 0xe6cbb3]), shops: [{ sd: 1, u0: 1, u1: w - 4 }] }); this.door(n, 0, w / 2); }
    // колесо обозрения
    this.wheel = { x: 500, z: 790, y: 24, r: 20 }; for (const s of [-1, 1]) this.box(500 - 1, 0, 790 + s * 3 - .5, 501, 24, 790 + s * 3 + .5, 0xe9ecec, { s: 10 });
    for (const x of [150, 300, 470, 760, 1080]) { this.box(x - 2, -2.9, RZ0 + .9, x + 2, -2.5, RZ0 + 16, 0xa27a4f, { s: 12 }); this.spots.push({ k: 'pier', x, z: RZ0 + 12 }); this.wedges.push({ x0: x + 2, z0: RZ0, x1: x + 10, z1: RZ0 + 1.6, ax: 0, ya: -2.5, yb: 0, st: 1 }); }
  }
  // ---------- Южный ----------
  south(r) {
    const X = [30, 220, 410, 600], Z = [850, 960, 1065, 1170];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const mz = (Z[j] + Z[j + 1]) / 2, mx = (X[i] + X[i + 1]) / 2, x0 = X[i] + this.hc(1, X[i], mz), x1 = X[i + 1] - this.hc(1, X[i + 1], mz), z0 = Z[j] + this.hc(0, Z[j], mx), z1 = Z[j + 1] - this.hc(0, Z[j + 1], mx), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      this.fill(2, x0, z0, x1, z1); this.fill(6, x0 + 22, z0 + 20, x1 - 22, z0 + 26); this.fill(6, x0 + 22, z1 - 26, x1 - 22, z1 - 20); this.fill(6, x0 + 20, z0 + 20, x0 + 26, z1 - 20); this.fill(6, x1 - 26, z0 + 20, x1 - 20, z1 - 20);
      const slab = (a, b, c, d, fl, k) => { const w = c - a > d - b, col = r.pick(PANEL), q = this.building(a, b, c, d, fl, { s: 3, c: col, bc: 0xc9c5bb, be: .13, gf: 3.2, fh: 3, par: .9, rc: 0x7d7a74, shops: r.p(.3) ? [{ sd: w ? (k ? 0 : 1) : 3, u0: 1, u1: 12, n: r.pick(['ПРОДУКТЫ', 'АПТЕКА', 'ПОЧТА', 'ПЕКАРНЯ']) }] : [] }), L = w ? c - a : d - b, s = w ? (k ? 1 : 0) : 2; for (let u = 8; u < L - 4; u += 16) this.door(q, s, u); for (const e of w ? [0, 1] : [2, 3]) for (let u = 4; u < L - 2; u += 8) { const on = r.p(.75); for (let f = 1; f < fl; f++) if (on || r.p(.3)) this.balc(q, e, u, q.y + 3.2 + (f - 1) * 3, r.pick([0x8fa8b0, 0xd9c7a8, 0xb5c0b0, col])); else if (r.p(.2)) this.hang(q, e, u, q.y + 4.1 + (f - 1) * 3); } return q; };
      if (i === 0 && j === 1) { const b = this.building(x0 + 4, z0 + 4, x0 + 44, z0 + 20, 3, { s: 4, c: 0xc9d3da, bc: 0x3f6f9f, shops: [{ sd: 0, u0: 14, u1: 28, n: 'ПОЛИЦИЯ' }], aw: 0 }); this.door(b, 0, 6); this.police.push({ x: x0 + 24, z: z0 + 24 }); for (let k = 0; k < 3; k++) this.lots.push({ x: x0 + 32 + k * 5, z: z0 + 30, a: 0, t: 'police' }); slab(x0 + 60, z0 + 4, x1 - 8, z0 + 18, r.i(5, 9)); slab(x0 + 8, z1 - 18, x1 - 40, z1 - 4, 9, 1); this.doomed = this.building(x1 - 30, z1 - 34, x1 - 6, z1 - 20, 5, { s: 3, c: 0xb9a58f, bc: 0x8e8577 }); }
      else if (i === 2 && j === 0) { const b = this.building(x0 + 5, z0 + 5, x0 + 60, z0 + 24, 5, { s: 4, c: 0xf1f3f1, bc: 0xc8463c, shops: [{ sd: 0, u0: 20, u1: 36, n: 'БОЛЬНИЦА' }], aw: 0 }); this.door(b, 0, 6); this.hosp.push({ x: x0 + 30, z: z0 + 30 }); for (let k = 0; k < 2; k++) this.lots.push({ x: x0 + 42 + k * 6, z: z0 + 34, a: 0, t: 'ambulance' }); slab(x0 + 74, z0 + 4, x1 - 6, z0 + 18, 12); slab(x0 + 10, z1 - 18, x1 - 30, z1 - 4, 9, 1); }
      else { const hi = r.i(5, 16); slab(x0 + 5, z0 + 4, cx - 8, z0 + 17, hi); slab(cx + 8, z0 + 4, x1 - 5, z0 + 17, r.i(5, 12)); slab(x0 + 5, z1 - 17, cx - 9, z1 - 4, r.i(5, 9), 1); slab(cx + 9, z1 - 17, x1 - 5, z1 - 4, r.i(5, 14), 1); if (r.p(.6)) slab(x0 + 4, z0 + 30, x0 + 17, z1 - 30, r.i(5, 9)); if (r.p(.6)) this.tower3(r, x1 - 19, cz - 9); }
      // двор
      this.fill(9, cx - 14, cz - 9, cx + 14, cz + 9); const bar = (a, b, c, d, y, e = .06, col = 0xd98a3a) => this.box(a - e, y - e, b - e, c + e, y + e, d + e, col); for (let k = 0; k < 3; k++) { const x = cx - 11 + k * 3; bar(x, cz - 6, x, cz - 6, 1.2, .06); this.box(x - .06, 0, cz - 6.06, x + .06, 2.3 - k * .4, cz - 5.94, 0x3f7fae); this.box(x + 2.4, 0, cz - 6.06, x + 2.52, 2.3 - k * .4, cz - 5.94, 0x3f7fae); this.box(x, 2.24 - k * .4, cz - 6.05, x + 2.5, 2.32 - k * .4, cz - 5.95, 0xd98a3a); } this.box(cx + 4, 0, cz - 4, cx + 7, 1.6, cz - 1, 0x4c93b8); this.box(cx + 7, 0, cz - 4, cx + 9, .8, cz - 1, 0xe0a23c); this.box(cx - 10, 0, cz + 3, cx - 5, .35, cz + 7, 0xc9a06a);
      for (let k = 0; k < 5; k++) if (r.p(.8)) this.box(x0 + 34 + k * 3.4, 0, cz + 14, x0 + 37.3 + k * 3.4, 2.5, cz + 20, [0x7d5a48, 0x5d7680, 0x6d7a5c][k % 3], { s: 9, sd: k });
      for (let k = 0; k < 24; k++) { const x = r.r(x0 + 24, x1 - 24), z = r.r(z0 + 29, z1 - 29); if (Math.abs(x - cx) < 16 && Math.abs(z - cz) < 11 || Math.abs(z - cz - 17) < 6 && x < x0 + 56) continue; if (!this.free(x, 1, z, 2)) continue; this.prop(r.p(.8) ? 'tree' : 'bush', x, 0, z); }
      for (let k = 0; k < 6; k++) { this.prop('bench', cx - 12 + k * 5, 0, cz + 10.4, Math.PI); this.lots.push({ x: x0 + 34 + k * 14, z: z0 + 23 + (k % 2 ? z1 - z0 - 46 : 0), a: Math.PI / 2 }); }
    }
  }
  tower3(r, x, z) { const q = this.building(x, z, x + 15, z + 18, r.i(12, 16), { s: 3, c: r.pick(PANEL), bc: 0xc9c5bb, gf: 3.2, fh: 3, par: .9 }); this.door(q, 3, 9); for (const e of [0, 1, 2, 3]) for (let f = 1; f < q.fl; f++) this.balc(q, e, 5, q.y + 3.2 + (f - 1) * 3, 0x9fb0b2); return q; }
  // ---------- Литейный ----------
  foundry(r) {
    const hall = (x0, z0, x1, z1, h, c) => { const q = this.building(x0, z0, x1, z1, 1, { s: 5, c, bc: 0x7a8387, gf: h, top: 0, par: .35, rc: 0x7b8286, roof: 0, be: .2 }); for (let y = 3.2; y < h - 1; y += 3.2) this.box(x0 - .16, y - .1, z0 - .16, x1 + .16, y + .08, z1 + .16, 0x7a8387, { nt: 1 }); const L = x1 - x0; for (let x = x0 + 3; x < x1 - 7; x += 9) this.prisms.push({ x0: x, z0: z0 + 2, x1: x + 7, z1: z1 - 2, y: h, h: 2.4, saw: 1, c: 0x9fb0b6 }), this.box(x, h, z0 + 2, x + 2.4, h + .8, z1 - 2, 0, { ghost: 0, hid: 1 }), this.boxes.pop(), this.box(x + 2.4, h, z0 + 2, x + 4.7, h + 1.6, z1 - 2, 0), this.boxes.pop(), this.box(x + 4.7, h, z0 + 2, x + 7, h + 2.4, z1 - 2, 0), this.boxes.pop(); q.roof = [x0 + 1.5, h, z0 + 1.2]; this.door(q, 0, L / 2); for (const s of [0, 1, 2, 3]) this.pipe(q, s, 1, 0, h); return q; };
    const X = [600, 800, 980, 1170], Z = [850, 960, 1065, 1170]; let first = null;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const mz = (Z[j] + Z[j + 1]) / 2, mx = (X[i] + X[i + 1]) / 2, x0 = X[i] + this.hc(1, X[i], mz) + 3, x1 = X[i + 1] - this.hc(1, X[i + 1], mz) - 3, z0 = Z[j] + this.hc(0, Z[j], mx) + 3, z1 = Z[j + 1] - this.hc(0, Z[j + 1], mx) - 3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, C = [0x9b6b52, 0x6f8792, 0xa8a08e, 0x7d8a6e, 0x8c5a48];
      this.fill(6, x0 - 3, z0 - 3, x1 + 3, z1 + 3); for (let x = x0; x < x1 - 3; x += 3) { if (r.p(.85) && Math.abs(x - cx) > 8) this.prop('hfence', x + 1.5, 0, z0 - 1.6, 0); if (r.p(.85) && Math.abs(x - cx) > 8) this.prop('hfence', x + 1.5, 0, z1 + 1.6, 0); }
      const a = hall(x0 + 4, z0 + 6, cx - 7, cz - 4, r.pick([9.6, 12.8, 16]), r.pick(C)), b = hall(cx + 7, z0 + 6, x1 - 4, cz + (r.p(.5) ? 6 : -4), r.pick([9.6, 12.8, 16, 19.2]), r.pick(C)), c = hall(x0 + 4, cz + 8, cx - 4, z1 - 4, r.pick([9.6, 12.8]), r.pick(C)); first ||= a;
      if (j < 2) for (const y of [7, 10]) { this.box(cx - 8, y, cz - 16, cx + 8, y + .9, cz - 15.1, 0xb8a36a, { s: 0 }); }
      if (i === 2 && j === 1) { const px = cx + 26, pz = cz + 26; let w = 4; for (let y = 0; y < 70; y += 3.2) { this.box(px - w, y, pz - w, px + w, y + 3.02, pz + w, y > 58 && (y / 3.2 | 0) % 2 ? 0xe8e4da : 0xa85e45, { s: 13 }); this.box(px - w - .2, y + 3.02, pz - w - .2, px + w + .2, y + 3.2, pz + w + .2, 0x8a7a6c, { nt: 1 }); w *= .965; } this.chimney = { x: px, z: pz, y: 71 }; }
      else for (let k = 0; k < 11; k++) { const x = cx + 6 + (k % 5) * 7, z = z1 - 7 - (k / 5 | 0) * 4.2; if (x + 6 > x1 - 2) continue; for (let l = 0; l < r.i(1, 3); l++) this.cont(r, x, l * 2.6, z); }
      for (let k = 0; k < 5; k++) { this.prop(r.p(.5) ? 'barrel' : 'crate', cx + r.r(-5, 5), 0, cz + r.r(-3, 14)); } this.lots.push({ x: cx, z: z0 + 12, a: 0, t: r.pick(['truck', 'van', 'truck']) }, { x: cx + 14, z: cz + 14, a: Math.PI / 2, t: r.pick(['van', 'sedan']) });
    }
    // порт: краны и контейнеры
    this.fill(6, 640, 774, 1190, 842); for (let k = 0; k < 40; k++) { const x = 652 + (k % 20) * 26, z = 806 + (k / 20 | 0) * 12; if (Math.abs(x - 980) < 26 || Math.abs(x - 720) < 12 || Math.abs(x - 880) < 12) continue; for (let l = 0; l < r.i(1, 4); l++) this.cont(r, x + r.r(-1, 1), l * 2.6, z); if (r.p(.6)) this.cont(r, x + 8, 0, z); }
    this.cranes = []; for (const x of [720, 880]) { const z = 792, y = 45, w = 1; this.box(x - 3, 0, z - 3, x + 3, .8, z + 3, 0xb9b4a8); this.box(x - w, .8, z - w, x + w, y + 7, z + w, 0xe0a52f, { s: 17 }); for (let h = 3.4; h < y; h += 2.8) this.box(x - w - .15, h, z - w - .15, x + w + .15, h + .14, z + w + .15, 0xc98d1e, { nt: 1 }); this.box(x - 14, y, z - .8, x + 40, y + 1.4, z + .8, 0xe0a52f, { s: 17 }); this.box(x - 14, y - 2.2, z - 1.2, x - 9, y + 1, z + 1.2, 0x8f9498); this.box(x + 1, y - 2.4, z + 1, x + 3.2, y, z + 3, 0xf0efe6); this.box(x + 28 - .04, 14, z - .04, x + 28 + .04, y, z + .04, 0x33383b, { ghost: 1 }); this.box(x + 26, 13, z - 1.2, x + 30, 14, z + 1.2, 0xb8372c); this.rails.push({ ax: x, ay: y + 7, az: z, bx: x + 40, by: y + 1.6, bz: z, k: 'cable', thick: 1 }); this.cranes.push({ x, z }); }
    this.cable(740, 45.2, 793, first.x1 - 1, first.h + 1.4, first.z0 + 1); // длинный спуск с крана на цех
    for (const x of [1030, 1110]) { for (const a of [-9, 9]) for (const z of [780, 800]) this.box(x + a - .7, 0, z - .7, x + a + .7, 22, z + .7, 0x3f79a3, { s: 17 }); this.box(x - 11, 22, 762, x + 11, 24, 802, 0x3f79a3, { s: 17 }); for (let h = 3; h < 22; h += 3) for (const a of [-9, 9]) this.box(x + a - .9, h, 799.1, x + a + .9, h + .14, 800.9, 0x2f6186, { nt: 1 }); }
    const sx = 1040; this.box(sx - 44, -4.4, 741, sx + 44, 2.2, 762, 0xa8432f, { s: 0, rc: 0x7d8488 }); for (let i = 0; i < 18; i++) { const x = sx - 40 + (i % 6) * 9; for (let l = 0; l < r.i(1, 3); l++) this.cont(r, x, 2.2 + l * 2.6, 744.5 + (i / 6 | 0) * 6); } this.box(sx + 26, 2.2, 742, sx + 40, 14, 761, 0xf0efe6, { s: 4, sd: 5 });
  }
  cont(r, x, y, z) { this.box(x, y, z - 1.2, x + 6, y + 2.58, z + 1.2, r.pick([0xb5493a, 0x2f6f9f, 0x3f8a6a, 0xd08a2f, 0x8a8f93, 0x7a4a72, 0xd9d4c6]), { s: 9, sd: r.i(1, 99) }); }
  // ---------- Холмы ----------
  hills(r) {
    const X = [30, 220, 600, 860, 980, 1170], put = (x, z, sd) => { const w = r.r(9, 12), d = r.r(8, 10), x0 = x - w / 2, z0 = z - d / 2, x1 = x + w / 2, z1 = z + d / 2; if (Math.hypot(x - 1076, z - 350) < 76 || Math.hypot(x - 1075, z - 92) < 22) return; if (!this.free(x, this.ground(x, z) + 2, z, 9)) return;
      const c = r.pick(HOUSE), fl = r.i(1, 2), q = this.building(x0, z0, x1, z1, fl, { s: 6, c, bc: 0xf3efe6, gf: 3, fh: 2.9, top: .1, par: 0, roof: 0, be: .3 }), rc = r.pick([0x9b4a38, 0x5f5a57, 0x7a4b3a, 0x46606a]); q.roof = [x, q.h + 2.6, z]; this.prisms.push({ x0: x0 - .5, z0: z0 - .5, x1: x1 + .5, z1: z1 + .5, y: q.h, h: 2.4, c: rc }); const n = 6, hd = (z1 - z0) / 2 + .5; for (let k = 0; k < n; k++) { const e = hd * (1 - (k + 1) / n) + .2; this.col(x0 - .5, q.h - .1, z - e - hd / n * .5, x1 + .5, q.h + (k + 1) * 2.4 / n, z + e + hd / n * .5, 3); } this.box(x + w * .25 - .4, q.h, z - .4, x + w * .25 + .4, q.h + 3.4, z + .4, 0x9a5a45, { s: 13 }); this.door(q, sd, w / 2); if (r.p(.5)) { const gx = x1 + 1.5; this.building(gx, z0 + 1, gx + 5, z1 - 1, 1, { s: 9, c: r.pick(HOUSE), gf: 2.8, top: 0, par: 0, roof: 0 }); }
      const f = sd === 0 ? 1 : -1, fz = z + f * (d / 2 + 5); for (let k = -3; k <= 3; k++) { const a = x + k * 3; if (k === 1 || !r.p(.9)) continue; this.prop('fence', a, this.ground(a, fz) - .05, fz, 0, { c: 0xe9e3d6 }); } if (r.p(.7)) this.prop(r.p(.5) ? 'pine' : 'tree', x - w / 2 - 4, this.ground(x - w / 2 - 4, z), z); if (r.p(.4)) this.lots.push({ x: x + 6, z: fz - f * 2, a: Math.PI / 2 }); return q; };
    for (let i = 0; i < 5; i++) for (const [z, s] of [[47, 1], [128, 0], [162, 1], [243, 0]]) for (let x = X[i] + 24; x < X[i + 1] - 18; x += r.r(33, 44)) if (Math.abs(x - 600) > 26) put(x, z, s); for (const [z, s] of [[277, 1], [423, 0], [457, 1], [593, 0]]) for (const [a, b] of [[884, 966], [1000, 1158]]) for (let x = a; x < b; x += r.r(32, 42)) put(x, z, s);
    const tx = 1075, tz = 92, g = this.ground(tx, tz); let w = 7; this.box(tx - 10, g - 4, tz - 10, tx + 10, g + 1, tz + 10, 0xc2bcae); for (let y = 0; y < 104; y += 3.2) { const a = w * (1 - y / 125); this.box(tx - a, g + 1 + y, tz - a, tx + a, g + 4.05 + y, tz + a, (y / 16 | 0) % 2 ? 0xe9ecec : 0xc2503e, { s: 17 }); this.box(tx - a - .22, g + 4.02 + y, tz - a - .22, tx + a + .22, g + 4.2 + y, tz + a + .22, 0x9aa3a8, { nt: 1 }); } for (const y of [58, 92]) { this.box(tx - 8, g + y, tz - 8, tx + 8, g + y + .5, tz + 8, 0xd5dadb); this.box(tx - 8, g + y + .5, tz - 8, tx + 8, g + y + 1.5, tz - 7.8, 0x6f7b80); this.box(tx - 8, g + y + .5, tz + 7.8, tx + 8, g + y + 1.5, tz + 8, 0x6f7b80); this.box(tx - 8, g + y + .5, tz - 8, tx - 7.8, g + y + 1.5, tz + 8, 0x6f7b80); this.box(tx + 7.8, g + y + .5, tz - 8, tx + 8, g + y + 1.5, tz + 8, 0x6f7b80); } this.box(tx - .4, g + 104, tz - .4, tx + .4, g + 120, tz + .4, 0xc2503e); this.tv = { x: tx, z: tz, y: g };
    this.cable(tx, g + 58.6, tz + 7.9, tx, this.ground(tx, 222) + 3.5, 222); this.box(tx - .3, this.ground(tx, 222), 222, tx + .3, this.ground(tx, 222) + 3.4, 222.6, 0x8a9398); this.cable(tx - 7.9, g + 92.6, tz, 912, this.ground(912, 92) + 4, 92); this.box(911, this.ground(912, 92) - 1, 91.4, 911.8, this.ground(912, 92) + 3.8, 92.6, 0x8a9398);
    for (let i = 0; i < 900; i++) { const x = r.r(4, 1196), z = r.p(.75) ? r.r(4, 254) : r.r(264, 604); if (z > 256 && x < 874) continue; if (this.type(x, z) !== 7 || Math.hypot(x - 1076, z - 350) < 70 || Math.hypot(x - 1075, z - 92) < 14) continue; const y = this.ground(x, z); if (!this.free(x, y + 1, z, 2.2)) continue; this.prop(r.p(.6) ? 'pine' : r.p(.8) ? 'tree' : 'bush', x, y - .1, z); }
    for (let i = 0; i < 420; i++) { const s = r.i(0, 3), p = r.r(-60, 1260), q = r.r(8, 62), x = s === 0 ? -q : s === 1 ? 1200 + q : p, z = s === 2 ? -q : s === 3 ? 1200 + q : p; if (z > 655 && z < 795) continue; this.prop(r.p(.7) ? 'pine' : 'tree', x, this.ground(x, z) - .1, z); }
    this.fill(4, 1022, 302, 1130, 398); for (const [x, z, l, h, a] of [[1040, 350, 9, 2.6, 0], [1092, 340, 7, 1.8, 0], [1070, 372, 10, 3.2, 1]]) { const y = this.ground(x, z); this.wedges.push(a ? { x0: x - 2.5, x1: x + 2.5, z0: z - l / 2, z1: z + l / 2, ax: 1, ya: y + h, yb: y - .1, st: 0 } : { x0: x - l / 2, x1: x + l / 2, z0: z - 2.5, z1: z + 2.5, ax: 0, ya: y - .1, yb: y + h, st: 0 }); }
  }
  // ---------- улицы ----------
  street(r) {
    for (const e of this.edges) { const l = e.l, a = (l.v ? e.a.z + e.a.h.w / 2 : e.a.x + e.a.v.w / 2) + 6, b = (l.v ? e.b.z - e.b.h.w / 2 : e.b.x - e.b.v.w / 2) - 6, o = l.w / 2 + .7; let k = 0;
      for (let p = a; p < b; p += 11, k++) for (const s of [-1, 1]) { const x = l.v ? l.c + s * o : p, z = l.v ? p : l.c + s * o; if (z > RZ0 - 6 && z < RZ1 + 6) { continue; } const y = this.ground(x, z), an = l.v ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0), n = (k + (s > 0 ? 1 : 0)) % 3, d = districtAt(x, z); if (n === 0) { if (k % 2 === (s > 0 ? 0 : 1) || l.w > 8) this.prop('lamp', x, y, z, an); } else if (l.s >= 3 && d !== 4 && d !== 5 && n === 1 && r.p(.75)) this.prop('tree', x + (l.v ? s * .5 : 0), y, z + (l.v ? 0 : s * .5)); else if (r.p(.12)) this.prop('bin', x, y, z, an); else if (r.p(.06)) this.prop('hydrant', x, y, z, an); else if (r.p(.05)) this.prop('post', x, y, z, an); else if (r.p(.1) && l.s >= 3 && d < 4) this.prop('kiosk', x + (l.v ? s * .9 : 0), y, z + (l.v ? 0 : s * .9), an, { w: 2.8, d: 1.7, c: r.pick([0x3d8f86, 0xd9803a, 0xb8574c, 0x4a78b0]), tx: r.pick(['КОФЕ', 'ПРЕССА', 'ЦВЕТЫ', 'ШАУРМА', 'СОКИ']) }); }
      if (l.w === 10 || l.w === 8) for (let p = a + 6; p < b - 6; p += 7) if (r.p(districtAt(l.v ? l.c : p, l.v ? p : l.c) === 5 ? .12 : .34)) { const s = r.p(.5) ? 1 : -1; if (l.w === 8) continue; this.lots.push({ x: l.v ? l.c + s * 4.05 : p, z: l.v ? p : l.c + s * 4.05, a: l.v ? (s > 0 ? Math.PI : 0) : (s > 0 ? Math.PI / 2 : -Math.PI / 2) }); } }
    for (const n of this.nodes) if (n.light) { const a = n.v.w / 2 + .6, b = n.h.w / 2 + .6, y = this.ground(n.x, n.z); n.tl = []; if (n.e[2]) n.tl.push(this.prop('tl', n.x - a, y, n.z - b, 0, { node: n.i })); if (n.e[0]) n.tl.push(this.prop('tl', n.x + a, y, n.z + b, Math.PI, { node: n.i })); if (n.e[3]) n.tl.push(this.prop('tl', n.x - a, y, n.z + b, Math.PI / 2, { node: n.i })); if (n.e[1]) n.tl.push(this.prop('tl', n.x + a, y, n.z - b, -Math.PI / 2, { node: n.i })); }
    // камеры на зданиях
    this.cams = []; for (const q of this.blds) { const d = q.d; if (r() < DINFO[d].cam * .55 && q.st < 6) { const sd = r.i(0, 3), L = sd < 2 ? q.x1 - q.x0 : q.z1 - q.z0, [x, z, a] = this.wp(q, sd, r.r(1, L - 1), .35); if (this.type(x + Math.sin(a) * 3, z + Math.cos(a) * 3) > 1 && d !== 1) continue; this.cams.push(this.prop('cam', x, q.y + 3.7, z, a)); } }
    // трамвайное кольцо
    this.stops = []; for (const [x, z, a] of [[300, 440, 0], [560, 440, 0], [820, 440, 0], [980, 640, 1], [980, 905, 1], [700, 960, 2], [500, 960, 2], [310, 960, 2], [220, 905, 3], [220, 560, 3]]) { this.stops.push({ x, z }); const v = a % 2; for (const s of [-1, 1]) { const px = v ? x + s * 8 : x + s * 5, pz = v ? z + s * 5 : z + s * 8; this.prop('stop', px, 0, pz, v ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0)); } }
  }
  metro(r) {
    const y = 8, X = 600; this.track = { x: X, y: y + .8, z0: 96, z1: 1020 }; const g = 0xc7c4bc; for (let z = 92; z < 1024; z += 66) { const e = Math.min(z + 66, 1024); this.box(X - 4, y, z, X + 4, y + .8, e, g, { rc: 0x8b8a86 }); for (const s of [-1, 1]) this.box(X + s * 3.95 - .1, y + .8, z, X + s * 3.95 + .1, y + 1.15, e, 0x8d979c); }
    for (let z = 100; z < 1024; z += 22) { if (LINES.some(l => !l.v && l.a <= X && l.b >= X && Math.abs(l.c - z) < l.w / 2 + 4)) continue; if (z > RZ0 && z < RZ1) continue; const q = this.ground(X, z); this.box(X - .7, q - 1, z - .7, X + .7, y, z + .7, 0xb5b2aa); }
    this.stations = [{ n: 'Холмы', z: 132 }, { n: 'Меридиан', z: 484 }, { n: 'Набережная', z: 648 }, { n: 'Южный', z: 1012 - 12 }];
    for (const s of this.stations) { const t = y + 1.8, a = s.z - 20, b = s.z + 20; for (const e of [-1, 1]) { const x0 = e < 0 ? X - 9.4 : X + 4.6, x1 = x0 + 4.8; this.box(x0, y + .9, a, x1, t, b, 0xd2cdc2, { rc: 0xb0aba0 }); const ox = e < 0 ? x0 : x1; this.box(ox - .1, t, a + (e > 0 ? 0 : 0), ox + .1, t + 1.1, b - 3, 0x6f8a93, { s: 10 }); this.box(x0, t + 3.4, a + 4, x1, t + 3.6, b - 4, 0x4f7f8c); for (const z of [a + 6, s.z, b - 6]) { this.box(x0 + 2.2, t, z - .15, x0 + 2.5, t + 3.4, z + .15, 0x6f8a93); } for (const z of [a + 3, b - 3]) this.box(x0 + 2, this.ground(x0 + 2, z) - 1, z - .5, x0 + 3, y + .9, z + .5, 0xb5b2aa);
        const gy = this.ground(ox, b + 10), sx0 = e < 0 ? x0 - 1.9 : x1; this.wedges.push({ x0: sx0, x1: sx0 + 1.9, z0: b - 3, z1: b + 13, ax: 1, ya: t, yb: gy, st: 1 }); this.rails.push({ ax: e < 0 ? sx0 : sx0 + 1.9, ay: t + 1, az: b - 3, bx: e < 0 ? sx0 : sx0 + 1.9, by: gy + 1, bz: b + 13, k: 'rail', post: 1 }); const [px, pz] = [(x0 + x1) / 2, b - 1]; this.box(px - 1.5, t + 2.2, pz, px + 1.5, t + 2.9, pz + .12, 0x23566b, { ghost: 1 }); this.spots.push({ k: 'metro', n: s.n, x: px, y: t, z: s.z }); } }
  }
  // ---------- адреса ----------
  addresses() { for (const q of this.blds) { const x = q.door ? q.door.x : (q.x0 + q.x1) / 2, z = q.door ? q.door.z : (q.z0 + q.z1) / 2; let b = 1e9; for (const l of LINES) { const p = l.v ? z : x; if (p < l.a - 12 || p > l.b + 12) continue; const c = l.v ? x : z, d = Math.abs(c - l.c); if (d < b) { b = d; q.line = l; q.num = Math.max(1, Math.round((l.v ? Math.abs(p - 725) : p - 20) / 22) * 2 + (c > l.c ? 0 : 1)); } } q.addr = q.line ? `${q.line.n}, ${q.num}` : 'Без адреса'; } }
  streetAt(x, z) { let b = 26, n = ''; for (const l of LINES) { const p = l.v ? z : x; if (p < l.a - 10 || p > l.b + 10) continue; const d = Math.abs((l.v ? x : z) - l.c); if (d < b) { b = d; n = l.n; } } return n; }
}
