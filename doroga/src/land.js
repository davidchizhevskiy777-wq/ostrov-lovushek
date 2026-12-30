// Край: отдельное место со своей землёй, водой, растениями, светом и жителями. Строится, когда туда приходишь.
import * as T from 'three';
import { U, clamp, lerp, sstep, vnoise, rng } from './core.js';
import { TX } from './assets.js';
import * as W from './world.js';
import { terrain, mountains, lake } from './ground.js';
import { KINDS, kin, woods } from './trees.js';
import { apply, atmos } from './atmos.js';
import { Crowd } from './crowd.js';

const CK = 8, key = (a, b) => a * 1000 + b;
export class Land {
  // o: size, x0, z0, path [[x,z]], base(x,z) крупный рельеф, fine(h,x,z,d,s) мелкий, grass, forest, paint -> [камень, скала, пепел, снег], keys (свет вдоль дороги), prog(p) 0..1
  constructor(o) { Object.assign(this, { N: 512, size: 256, x0: -128, z0: -192, lights: [], R: 40, wet: () => false, gt: [1, 1, 1], prog: () => 0, pr: 34 }, o); this.X0 = this.x0; this.Z0 = this.z0; this.SIZE = this.size; this.TX = this.size / this.N; this.reset(); }
  reset() { this.scene = new T.Scene(); this.cell = new Map(); this.solids = []; this.decks = []; this.lights = []; this.spots = []; this.flora = []; this.ticks = []; this.ready = false; this.reg = {}; }
  gx(x) { return (x - this.X0) / this.TX - .5; } gz(z) { return (z - this.Z0) / this.TX - .5; }
  async build(step) {
    const { N, TX: C } = this, c = new T.CatmullRomCurve3(this.path.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'); this.len = c.getLength(); this.P = c.getSpacedPoints(Math.max(60, Math.round(this.len / .6))); const D = this.D = new Float32Array(N * N).fill(60), S = this.SS = new Float32Array(N * N), H = this.Ht = new Float32Array(N * N), n = Math.ceil(this.pr / C); this.canopy = new Float32Array(N * N);
    this.P.forEach((p, k) => { const cx = Math.round(this.gx(p.x)), cz = Math.round(this.gz(p.z)); for (let j = Math.max(0, cz - n); j <= Math.min(N - 1, cz + n); j++) for (let i = Math.max(0, cx - n); i <= Math.min(N - 1, cx + n); i++) { const dx = (i + .5) * C + this.X0 - p.x, dz = (j + .5) * C + this.Z0 - p.z, d = Math.sqrt(dx * dx + dz * dz), q = j * N + i; if (d < D[q]) { D[q] = d; S[q] = k / (this.P.length - 1); } } }); await step();
    const X = i => (i + .5) * C + this.X0, Z = j => (j + .5) * C + this.Z0, st = 3, M = Math.ceil(N / st) + 2, G = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) G[j * M + i] = this.base(X(i * st), Z(j * st)); await step();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i / st | 0, b = j / st | 0, u = i / st - a, v = j / st - b, g = b * M + a, q = j * N + i, h = (G[g] * (1 - u) + G[g + 1] * u) * (1 - v) + (G[g + M] * (1 - u) + G[g + M + 1] * u) * v; H[q] = this.fine ? this.fine(h, X(i), Z(j), D[q], S[q]) : h; } await step();
    const hf = new Uint16Array(N * N), F = T.DataUtils.toHalfFloat; for (let q = 0; q < N * N; q++) hf[q] = F(clamp(H[q], -30, 250)); this.tH = new T.DataTexture(hf, N, N, T.RedFormat, T.HalfFloatType); this.tH.magFilter = this.tH.minFilter = T.LinearFilter; this.tH.needsUpdate = true; this.maps();
    await this.make(this, step); await step(); for (const f of this.flora) f.build(); this.mask(); this.maps(); if (this.ground !== 0) terrain(this.scene, TX, this, { land: 1, ...(this.look || {}) }); await step(); this.ready = true;
  }
  hot(x, z) { return this.fineAt ? this.fineAt(x, z) : this.dPath(x, z) < 30; }
  maps() { U.uHM.value = this.tH; if (this.tM) { U.uMM.value = this.tM; U.uM2.value = this.t2; } U.uHB.value.set(this.X0, this.Z0, 1 / this.SIZE, this.SIZE); U.uGT.value.set(...this.gt); }
  mask() {
    const { N, TX: C, Ht: H, D, SS } = this, m = new Uint8Array(N * N * 4), m2 = new Uint8Array(N * N * 4), rut = this.look && this.look.rut === 0 ? 0 : 1; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, x = (i + .5) * C + this.X0, z = (j + .5) * C + this.Z0, d = D[q], h = H[q], hx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], hz = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], ny = 1 / Math.sqrt(1 + (hx * hx + hz * hz) / (4 * C * C)), f = this.forest ? this.forest(x, z) : 0, p = this.paint ? this.paint(x, z, d, h, SS[q], ny) : [0, 0, 0, 0], n = vnoise(x * .9, z * .9);
      let g = sstep(.15, .5, h + .25) * lerp(1, .5 + .35 * vnoise(x * .2, z * .2), f) * sstep(.72, .84, ny); g *= rut ? lerp(.17 + .1 * n, 1, sstep(.9, 2.6, d + n * .7)) * sstep(.12, .34, Math.abs(d - .78 - (n - .5) * .3)) : sstep(1.1, 2.3, d + n * .8); g *= (1 - sstep(.15, .5, p[0])) * (1 - sstep(.2, .6, p[1])) * (1 - sstep(.2, .7, p[2])) * (1 - sstep(.1, .5, p[3])); if (this.grass) g *= this.grass(x, z, d, h); for (const b of this.bare || []) { const w = Math.hypot(x - b[0], z - b[1]); if (w < b[2] + 1) g *= sstep(b[2] * .8, b[2] + .7, w); }
      m[q * 4] = clamp(d / 8) * 255; m[q * 4 + 1] = f * 255; m[q * 4 + 2] = clamp(g) * 255; m[q * 4 + 3] = clamp(this.canopy[q]) * 255; for (let k = 0; k < 4; k++) m2[q * 4 + k] = clamp(p[k]) * 255; }
    const mk = a => { const t = new T.DataTexture(a, N, N, T.RGBAFormat, T.UnsignedByteType); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }; this.tM = mk(m); this.t2 = mk(m2);
  }
  at(A, x, z) { const N = this.N, a = clamp(this.gx(x), 0, N - 1.001), b = clamp(this.gz(z), 0, N - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * N + i; return (A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + N] * (1 - u) + A[q + N + 1] * u) * v; }
  hAt(x, z) { return this.at(this.Ht, x, z); } dPath(x, z) { return this.at(this.D, x, z); }
  shade(x, z, R, k) { const { N, TX: C, canopy: c } = this, n = Math.ceil(R / C), cx = Math.round(this.gx(x)), cz = Math.round(this.gz(z)); for (let j = Math.max(0, cz - n); j <= Math.min(N - 1, cz + n); j++) for (let i = Math.max(0, cx - n); i <= Math.min(N - 1, cx + n); i++) { const d = Math.hypot(i - cx, j - cz) * C / R; if (d < 1) { const q = j * N + i; c[q] = 1 - (1 - c[q]) * (1 - k * (1 - d * d)); } } }
  // полы, лестницы и мосты: прямоугольник с высотой y(u,v), u поперёк, v вдоль
  deck(x, z, w, d, y, a = 0, k = 'stone') { this.decks.push({ x, z, w: w / 2, d: d / 2, y: typeof y === 'number' ? () => y : y, c: Math.cos(a), s: Math.sin(a), k }); }
  deckAt(x, z) { let y = -99; for (const o of this.decks) { const dx = x - o.x, dz = z - o.z, u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c; if (Math.abs(u) <= o.w && Math.abs(v) <= o.d) { const h = o.y(u, v); if (h > y) { y = h; this.dk = o; } } } return y; }
  deckY(x, z) { return this.deckAt(x, z); } groundAt(x, z) { return Math.max(this.hAt(x, z), this.deckAt(x, z)); }
  solid(o) { this.solids.push(o); const R = o.r ?? Math.hypot(o.w, o.d) / 2, c = this.cell; for (let a = Math.floor((o.x - R - 1) / CK); a <= Math.floor((o.x + R + 1) / CK); a++) for (let b = Math.floor((o.z - R - 1) / CK); b <= Math.floor((o.z + R + 1) / CK); b++) { const k = key(a, b); if (!c.has(k)) c.set(k, []); c.get(k).push(o); } return o; }
  near(x, z) { return this.cell.get(key(Math.floor(x / CK), Math.floor(z / CK))) || []; }
  inside(x, z) { const e = 6; return x > this.X0 + e && x < this.X0 + this.SIZE - e && z > this.Z0 + e && z < this.Z0 + this.SIZE - e && (this.bound ? this.bound(x, z) : this.dPath(x, z) < this.R); }
  // круча, глубокая вода и край карты не пускают дальше
  limit(p, ox, oz) { const y0 = this.groundAt(ox, oz), bad = (x, z) => { const y = this.groundAt(x, z), d = Math.hypot(x - ox, z - oz); return d > 1e-5 && (y - y0 > .1 + d * 1.35 || y0 - y > .3 + d * 1.9 || (this.deckAt(x, z) < y && this.hAt(x, z) < -.3) || !this.inside(x, z)); }; if (bad(p.x, p.z)) { if (!bad(ox, p.z)) p.x = ox; else if (!bad(p.x, oz)) p.z = oz; else { p.x = ox; p.z = oz; } } }
  light(x, y, z, c, R, fl = .1) { this.lights.push({ x, y, z, c, R, fl, ph: x * 3.7 + z }); }
  /* ---------- растения ---------- */
  kind(name, k, seeds, near, far, lm, bk, o) { const w = woods(TX); this.reg[name] = seeds.map(s => { const f = kin(this.scene, k, s, near, far, [bk || w.bark, lm || (k === 'fir' ? w.needles : k === 'bush' || k === 'shrub' ? w.bushL : w.leaf)], o); this.flora.push(f); return f; }); this.reg[name].k = KINDS[k]; }
  plant(name, x, z, s = 1, o = {}) { const r = this.r ||= rng(this.seed || 5), A = this.reg[name], K = A.k, f = A[o.v ?? (r() * A.length | 0)], t = .82 + r() * .36, w = r(), y = o.y ?? this.hAt(x, z) - .05; f.add(x, y, z, s, o.ry ?? r() * 6.28, o.tint || [t * (.9 + w * .25), t, t * (.72 + r() * .3), r()], .92 + r() * .16); if (o.sol !== 0) this.solid({ x, z, r: (o.sol || K.r0 * (K.stems > 1 ? 2.2 : 1.25)) * s, tree: 1 }); if (o.sh !== 0) this.shade(x, z, f.R * s * 1.15, o.sh || .7); }
  // разбросать: f(x,z,r) -> null или {k, s, R, ...}
  scatter(n, f, seed = 9, box) { const r = rng(seed), G = 6, g = this.grid ||= new Map(), kk = (a, b) => a + ',' + b, B = box || [this.X0 + 3, this.Z0 + 3, this.X0 + this.SIZE - 3, this.Z0 + this.SIZE - 3]; for (let i = 0; i < n; i++) { const x = lerp(B[0], B[2], r()), z = lerp(B[1], B[3], r()), e = f(x, z, r); if (!e) continue; const a = Math.floor(x / G), b = Math.floor(z / G); let ok = true; for (let p = -2; p <= 2 && ok; p++) for (let q = -2; q <= 2 && ok; q++) for (const m of g.get(kk(a + p, b + q)) || []) if (Math.hypot(m[0] - x, m[1] - z) < Math.max(e.R, m[2])) { ok = false; break; } if (!ok) continue; this.plant(e.k, x, z, e.s, e); const k = kk(a, b); if (!g.has(k)) g.set(k, []); g.get(k).push([x, z, e.m ?? e.R * .85]); } }
  mark(x, z, R) { const g = this.grid ||= new Map(), k = Math.floor(x / 6) + ',' + Math.floor(z / 6); if (!g.has(k)) g.set(k, []); g.get(k).push([x, z, R]); }
  /* ---------- жители ---------- */
  folk() { return this.crowd ||= new Crowd(this.scene); }
  who(id, x, z, yaw, o = {}) { const N = this.folk().add(id, x, this.groundAt(x, z) + (o.up || 0), z, yaw, o); if (!o.walk && !o.nosol) this.solid({ x, z, r: .32 }); return N; }
  air(p, gfx) { return atmos(this.prog(p), gfx, this.keys); }
  hills(o) { return mountains(this.scene, this, o); } lake(x, z, w, d, k, y) { this.water = lake(this.scene, TX, x, z, w, d, k, y); return this.water; }
  drop() { this.scene.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.material.dispose(); }); for (const t of [this.tH, this.tM, this.t2]) t && t.dispose(); this.crowd = null; this.grid = null; this.r = null; this.tM = null; this.bare = null; this.reset(); }
}
