// Тело: поза из 15 точек, обратная кинематика, ragdoll и травмы. Одинаково для игрока и всех жителей.
import { clamp, lerp, smooth, damp, G, TAU, R } from './core.js';
// 0 таз 1 грудь 2 голова | 3 плечоЛ 4 локоть 5 кисть | 6 плечоП 7 8 | 9 бедроЛ 10 колено 11 стопа | 12 бедроП 13 14
export const UA = .29, FA = .27, TH = .45, SH = .44, HIP = .95;
const { sin, cos, sqrt, abs, min, max, hypot, PI } = Math;
const L = new Float32Array(45);
const put = (i, r, u, f) => { L[i * 3] = r; L[i * 3 + 1] = u; L[i * 3 + 2] = f; };
function limb(A, B, C, tr, tu, tf, l1, l2, pr, pu, pf) {
  const a = A * 3, ar = L[a], au = L[a + 1], af = L[a + 2]; let dr = tr - ar, du = tu - au, df = tf - af, d = hypot(dr, du, df) || 1e-4; const q = clamp(d, abs(l1 - l2) + .03, l1 + l2 - .004); dr /= d; du /= d; df /= d;
  const x = (l1 * l1 - l2 * l2 + q * q) / (2 * q), h = sqrt(max(0, l1 * l1 - x * x)), k = pr * dr + pu * du + pf * df; let nr = pr - dr * k, nu = pu - du * k, nf = pf - df * k; const n = hypot(nr, nu, nf) || 1; nr /= n; nu /= n; nf /= n;
  put(B, ar + dr * x + nr * h, au + du * x + nu * h, af + df * x + nf * h); put(C, ar + dr * q, au + du * q, af + df * q);
}
function torso(pr, pu, pf, lr, lu, lf, tw, hr = 0, hu = 0, hf = 0) { // таз, направление спины, скручивание, сдвиг головы
  const n = hypot(lr, lu, lf) || 1; lr /= n; lu /= n; lf /= n; put(0, pr, pu, pf); const c1 = pr + lr * .5, c2 = pu + lu * .5, c3 = pf + lf * .5; put(1, c1, c2, c3); put(2, c1 + lr * .235 + hr, c2 + lu * .235 + hu, c3 + lf * .235 + .035 + hf);
  let rr = cos(tw), rf = -sin(tw), k = rr * lr + rf * lf, xr = rr - lr * k, xu = -lu * k, xf = rf - lf * k, m = hypot(xr, xu, xf) || 1; xr /= m; xu /= m; xf /= m; for (const [i, s] of [[3, -1], [6, 1]]) put(i, c1 + xr * s * .195 - lr * .03, c2 + xu * s * .195 - lu * .03, c3 + xf * s * .195 - lf * .03);
  rr = cos(-tw * .6); rf = -sin(-tw * .6); k = rr * lr + rf * lf; xr = rr - lr * k * .5; xu = -lu * k * .5; xf = rf; for (const [i, s] of [[9, -1], [12, 1]]) put(i, pr + xr * s * .1 - lr * .02, pu + xu * s * .1 - lu * .02, pf + xf * s * .1 - lf * .02);
}
const armL = (r, u, f, pr = -.5, pu = -.6, pf = -.7) => limb(3, 4, 5, r, u, f, UA, FA, pr, pu, pf), armR = (r, u, f, pr = .5, pu = -.6, pf = -.7) => limb(6, 7, 8, r, u, f, UA, FA, pr, pu, pf);
const legL = (r, u, f, pr = -.12, pu = .1, pf = 1) => limb(9, 10, 11, r, u, f, TH, SH, pr, pu, pf), legR = (r, u, f, pr = .12, pu = .1, pf = 1) => limb(12, 13, 14, r, u, f, TH, SH, pr, pu, pf);
const AN = .085;
export const POSES = {
  move(a) { // ходьба, бег, спринт: опорная нога не скользит
    const v = a.v, w = clamp((v - 1) / 6, 0, 1), s = clamp((v - 6) / 4.5, 0, 1), duty = lerp(.6, .33, w), cyc = lerp(1.45, 3.5, w) + s * .8, amp = min(.62, cyc * duty / 2) * clamp(v / 1.1, 0, 1), lift = lerp(.1, .34, w) + s * .16, ph = a.ph, lm = a.limp || 0;
    const foot = t => { t = t - Math.floor(t); if (t < duty) return [amp - 2 * amp * t / duty, 0]; const q = (t - duty) / (1 - duty); return [-amp + 2 * amp * smooth(q) + (q < .5 ? -.12 * w * sin(q * TAU) : .1 * w * sin((q - .5) * PI)), lift * sin(PI * Math.pow(q, .75))]; };
    const A = foot(ph), B = foot(ph + .5), bob = (lerp(.018, .055, w)) * cos((ph * 2 - duty * .5) * TAU) * clamp(v, 0, 1), k = sin(ph * TAU + .6), lean = lerp(.02, .2, w) + s * .16 + (a.acc || 0) * .05;
    const idl = 1 - clamp(v / 1.1, 0, 1); torso((lm ? lm * .07 : 0) * sin(ph * TAU), HIP - .035 * w - .02 + idl * .048 - abs(lm) * .04 + bob, 0, (a.turn || 0) * .2 + lm * .08, 1, lean, k * lerp(.1, .3, w)); const br = sin((a.t || 0) * 1.7) * .006;
    legL(-.1, AN + A[1], A[0] - w * .06); legR(.1, AN + B[1], B[0] - w * .06); const sw = lerp(.18, .36, w) * clamp(v, 0, 1), e = lerp(.5, .16, w), hy = L[4] - .03;
    armL(-.24 - .02 * w, hy - e - .02 + max(0, -k) * .2 * w + br, .06 * w + .03 - k * sw + L[5], -.4, -.4, -1); armR(.24 + .02 * w, hy - e - .02 + max(0, k) * .2 * w + br, .06 * w + .03 + k * sw + L[5], .4, -.4, -1);
  },
  air(a) { const v = a.vy, up = clamp(v / 6, 0, 1), dn = clamp(-v / 14, 0, 1), t = a.t, fl = dn > .75 ? (dn - .75) * 4 : 0, q = a.sd || 1; torso(0, HIP, 0, 0, 1, .16 - dn * .1, .15 * q); const kick = sin(t * 13) * .16 * fl;
    legL(-.12, AN + (q > 0 ? .42 : .16) * (1 - dn * .55) + kick, q > 0 ? .3 : -.34); legR(.12, AN + (q > 0 ? .16 : .42) * (1 - dn * .55) - kick, q > 0 ? -.34 : .3); const y = 1.3 + dn * .28, w = .42 + dn * .2;
    armL(-w, y + up * .3 + sin(t * 15) * .24 * fl, .22 + cos(t * 15) * .2 * fl, -.3, -1, -.3); armR(w, y + up * .3 + cos(t * 14) * .24 * fl, .22 + sin(t * 14) * .2 * fl, .3, -1, -.3); },
  tuck(a) { const s = a.spin || 0; torso(0, .42, 0, 0, 1, .75, 0, 0, -.06, .06); legL(-.13, .3, .12); legR(.13, .3, .12); armL(-.2, .42, .42); armR(.2, .42, .42); spin(s, .45); },
  roll(a) { torso(0, .4, 0, .1, 1, .95, .2, 0, -.08, .05); legL(-.12, .3, .1); legR(.12, .3, .16); armL(-.16, .4, .46); armR(.16, .4, .4); spin(a.p * TAU, .4); },
  slide(a) { torso(0, .32, -.1, -.2, .8, -.55, .3, 0, .06, .1); legL(-.12, .12, .82, 0, 1, .2); legR(.14, .22, .3, .2, 1, .4); armL(-.44, .22, -.42, -1, .2, -.5); armR(.34, .62, .2, 1, -.2, 0); },
  land(a) { const k = a.k; torso(0, HIP - .42 * k, -.12 * k, 0, 1, .2 + .55 * k, 0); legL(-.15, AN, .06); legR(.17, AN, -.14 * k); armL(-.36, .95 - .55 * k, .3 + .1 * k); armR(.42, 1 - .2 * k, .1); },
  vault(a) { const p = a.p, h = a.h; torso(-.12, HIP - .05 + .1 * sin(p * PI), 0, .5, 1, .5, .4); limb(3, 4, 5, -.3, h, lerp(.45, -.55, p), UA, FA, -1, 0, -.4); armR(.5, 1.35, .2); legL(.1, h * .55 + .32, lerp(-.3, .7, p)); legR(.32, h * .55 + .42, lerp(-.5, .55, p)); },
  wallup(a) { const s = sin(a.ph * TAU); torso(0, HIP - .06, -.05, 0, 1, .06, s * .15); legL(-.12, .32 + .22 * s, .3); legR(.12, .32 - .22 * s, .3); armL(-.2, 1.72 + .16 * s, .3); armR(.2, 1.72 - .16 * s, .3); },
  wallrun(a) { const s = a.side, q = a.ph * TAU; torso(-s * .16, HIP - .1, 0, -s * .42, 1, .2, sin(q) * .25); legL(s * .2 - .06, .16 + max(0, cos(q)) * .34, sin(q) * .5); legR(s * .2 + .06, .16 + max(0, -cos(q)) * .34, -sin(q) * .5); const w = (r, i) => i; if (s > 0) { armR(.46, 1.38, .1); armL(-.62, 1.2, -.05); } else { armL(-.46, 1.38, .1); armR(.62, 1.2, -.05); } },
  hang(a) { // кисти на реальной кромке
    const h = a.h, s = a.sw || 0, w = a.wall !== 0, m = a.mv || 0; torso(s * .12, .84, -.13, -s * .1, 1, .1, s * .12, 0, .02, -.05); limb(3, 4, 5, h[0], h[1], h[2], UA, FA, -1, -.6, -.3); limb(6, 7, 8, h[3], h[4], h[5], UA, FA, 1, -.6, -.3);
    if (w) { legL(-.14 + s * .1, .3 + .07 * sin(m), .22, -.7, .3, 1); legR(.15 + s * .1, .2 - .07 * sin(m), .22, .7, .3, 1); } else { legL(-.09, .03, -.1 + .1 * sin(m)); legR(.09, .05, -.04 - .1 * sin(m)); } },
  leap(a) { const h = a.h, p = a.p; torso(0, .92, -.12, 0, 1, .14, 0, 0, .05, -.04); limb(3, 4, 5, h[0], h[1], h[2], UA, FA, -1, -.6, -.3); limb(6, 7, 8, h[3], h[4], h[5], UA, FA, 1, -.6, -.3); legL(-.12, lerp(.5, .1, p), .2, -.5, .3, 1); legR(.14, lerp(.24, .02, p), .16, .5, .3, 1); },
  mantle(a) { const p = a.p, h = a.h, d = smooth(p * 1.6), e = smooth(p * 2 - 1); torso(0, lerp(.8, HIP - .1, p), lerp(-.1, -.02, p), 0, 1, lerp(.2, .8, d) * (1 - e * .85), 0); limb(3, 4, 5, h[0], h[1], h[2], UA, FA, -1, .2, -.6); limb(6, 7, 8, h[3], h[4], h[5], UA, FA, 1, .2, -.6); legL(-.13, lerp(.25, AN, e), .15); legR(.17, lerp(.12, lerp(.72, AN, e), d), lerp(.1, .24, d), .6, .3, 1); },
  pipe(a) { const s = sin(a.ph * TAU) * .16; torso(0, .84, -.16, 0, 1, .12, 0); armL(-.07, 1.62 + s, .24, -1, -.4, -.4); armR(.07, 1.62 - s, .24, 1, -.4, -.4); legL(-.1, .3 - s, .2, -1, .2, .7); legR(.1, .3 + s, .2, 1, .2, .7); },
  rail(a) { const b = a.b || 0; torso(b * .1, .7, 0, b * .4, 1, .12, .55, 0, 0, .02); legL(-.02, AN, .3, -.5, .2, 1); legR(.02, AN, -.28, .6, .2, .8); armL(-.6, 1.12 - b * .5, .1); armR(.6, 1.12 + b * .5, -.02); },
  balance(a) { const b = a.b || 0, s = sin(a.ph * TAU), v = clamp(a.v / 2, 0, 1); torso(b * .12, HIP - .05, 0, b * .5, 1, .05, 0); legL(-.02, AN + max(0, cos(a.ph * TAU)) * .1 * v, s * .3 * v + .05); legR(.02, AN + max(0, -cos(a.ph * TAU)) * .1 * v, -s * .3 * v - .05); armL(-.62, 1.34 - b * .6, 0); armR(.62, 1.34 + b * .6, 0); },
  swim(a) { const q = a.ph * TAU, f = clamp(a.v / 2, 0, 1); torso(0, lerp(.9, 1.28, f), -.2 * f, 0, lerp(1, .22, f), f, sin(q) * .3 * f); armL(-.3, 1.3 + sin(q) * .35, .3 + cos(q) * .45 * f); armR(.3, 1.3 - sin(q) * .35, .3 - cos(q) * .45 * f); legL(-.12, lerp(.2, 1.15, f) + sin(q * 2) * .1, lerp(0, -1, f)); legR(.12, lerp(.2, 1.15, f) - sin(q * 2) * .1, lerp(0, -1, f)); },
  drive(a) { const s = a.st || 0; torso(0, .5, 0, 0, 1, -.22, 0); legL(-.14, .2, .68); legR(.14, .2, .7); armL(-.17, 1.0 - s * .1, .44, -1, -.6, 0); armR(.17, 1.0 + s * .1, .44, 1, -.6, 0); },
  ride(a) { torso((a.st || 0) * .2, .78, -.05, (a.st || 0) * .4, 1, .28, 0); legL(-.16, .3, .22); legR(.16, .3, .22); armL(-.3, 1.05, .5, -1, -.3, 0); armR(.3, 1.05, .5, 1, -.3, 0); },
  sit(a) { torso(0, .52, 0, 0, 1, .06, 0); legL(-.12, AN, .42); legR(.12, AN, .42); armL(-.16, .62, .3); armR(.16, .62, .3); },
  hit(a) { const p = a.p, k = sin(clamp(p * 1.35, 0, 1) * PI), n = a.n; POSES.move({ v: 0, ph: 0, t: 0 }); torso(0, HIP - .07, .06 * k, 0, 1, .16 + .1 * k, (n % 2 ? 1 : -1) * .75 * k * (n === 2 ? -1 : 1)); if (n === 2) { legL(-.12, AN, -.1); legR(.08, lerp(AN, 1.05, k), lerp(-.25, .92, k), .3, .4, 1); armL(-.3, 1.3, .22); armR(.36, 1.2, -.1); } else { legL(-.14, AN, .26); legR(.16, AN, -.26); const A = [lerp(-.16, -.02, k), lerp(1.36, 1.46, k), lerp(.28, .66, k)], B = [.16, 1.38, .26]; if (n) { armL(-A[0] * -1, B[1], B[2]); armR(-A[0], A[1], A[2]); } else { armL(A[0], A[1], A[2]); armR(B[0], B[1], B[2]); } } },
  guard() { torso(0, HIP - .07, 0, 0, 1, .14, .35); legL(-.15, AN, .22); legR(.17, AN, -.22); armL(-.12, 1.42, .32); armR(.14, 1.36, .24); },
  hands(a) { POSES.move(a); armL(-.3, 1.82, .08, -1, .2, 0); armR(.3, 1.82, .08, 1, .2, 0); },
  phone(a) { POSES.move(a); armR(.13, 1.6, .17, 1, -.8, -.2); },
  film(a) { POSES.move(a); armL(-.08, 1.5, .42); armR(.08, 1.5, .42); },
  aid() { torso(0, .5, 0, 0, 1, .5, 0); legL(-.14, AN, .3); legR(.16, .1, -.3, 0, -.2, 1); armL(-.12, .42, .5); armR(.12, .42, .52); },
  cower() { torso(0, .45, 0, 0, 1, .7, 0, 0, -.08, 0); legL(-.13, AN, .12); legR(.13, AN, .06); armL(-.1, 1.02, .42); armR(.1, 1.02, .42); },
  crawl(a) { const s = sin(a.ph * TAU); torso(0, .2, -.2, 0, .32, 1, 0, 0, .1, 0); armL(-.26, .06, .62 + s * .2); armR(.26, .06, .62 - s * .2); legL(-.14, .08, -.95 - s * .1, -1, .1, .3); legR(.14, .08, -.95 + s * .1, 1, .1, .3); },
  aim(a) { POSES.move(a); armL(-.02, 1.42 + a.up * .5, .5, -1, -.6, 0); armR(.06, 1.44 + a.up * .55, .56, 1, -.5, 0); },
  carry(a) { POSES.move(a); armL(-.2, 1.05, .4); armR(.2, 1.05, .4); }, talk(a) { POSES.move({ v: 0, ph: 0, t: a.t }); const s = sin(a.t * 5); armR(.26, 1.12 + s * .08, .3 + s * .05); }, tpose() { torso(0, HIP, 0, 0, 1, 0, 0); legL(-.1, AN, 0); legR(.1, AN, 0); armL(-.7, 1.4, 0); armR(.7, 1.4, 0); },
};
function spin(a, c) { const s = sin(a), k = cos(a); for (let i = 0; i < 45; i += 3) { const u = L[i + 1] - c, f = L[i + 2]; L[i + 1] = c + u * k - f * s; L[i + 2] = u * s + f * k; } }

const BONES = [[0, 1], [1, 2], [1, 3], [1, 6], [3, 6], [3, 4], [4, 5], [6, 7], [7, 8], [0, 9], [0, 12], [9, 12], [9, 10], [10, 11], [12, 13], [13, 14], [3, 9], [6, 12], [3, 12], [6, 9], [2, 3], [2, 6], [0, 3], [0, 6], [1, 9], [1, 12]];
const LIM = [[9, 11, .42], [12, 14, .42], [3, 5, .2], [6, 8, .2], [10, 13, .14], [11, 14, .12], [2, 0, .6], [10, 1, .42], [13, 1, .42], [5, 8, .12], [4, 1, .2], [7, 1, .2]];
let LEN = null; const RAD = [.13, .15, .13, .08, .06, .05, .08, .06, .05, .1, .07, .06, .1, .07, .06];
export const ZONE = [1, 1, 0, 1, 2, 2, 1, 3, 3, 1, 4, 4, 1, 5, 5], ZN = ['Голова', 'Торс', 'Левая рука', 'Правая рука', 'Левая нога', 'Правая нога'];
export class Rig {
  constructor() { this.L = new Float32Array(45); this.W = new Float32Array(45); this.P = new Float32Array(45); this.first = true; this.still = 0; this.sleep = false; this.fx = 0; this.fz = 1; this.air = 0;
    if (!LEN) { POSES.tpose(); LEN = BONES.map(([a, b]) => hypot(L[a * 3] - L[b * 3], L[a * 3 + 1] - L[b * 3 + 1], L[a * 3 + 2] - L[b * 3 + 2])); } }
  pose(kind, a, x, y, z, yaw, dt, k = 20) {
    POSES[kind](a); const S = this.L; if (this.first) { S.set(L); this.first = false; } else { const e = 1 - Math.exp(-k * dt); for (let i = 0; i < 45; i++) S[i] += (L[i] - S[i]) * e; }
    const s = sin(yaw), c = cos(yaw), W = this.W, P = this.P; P.set(W); for (let i = 0; i < 45; i += 3) { const r = S[i], f = S[i + 2]; W[i] = x - c * r + s * f; W[i + 1] = y + S[i + 1]; W[i + 2] = z + s * r + c * f; } this.fx = s; this.fz = c;
  }
  local(p, x, y, z, yaw) { const s = sin(yaw), c = cos(yaw), dx = p[0] - x, dz = p[2] - z; return [-c * dx + s * dz, p[1] - y, s * dx + c * dz]; } // мир → (вправо, вверх, вперёд)
  limp(vx, vy, vz, dt = 1 / 60, imp) { // передать управление физике
    const W = this.W, P = this.P; for (let i = 0; i < 45; i += 3) { P[i] = W[i] - vx * dt + (R() - .5) * .004; P[i + 1] = W[i + 1] - vy * dt; P[i + 2] = W[i + 2] - vz * dt + (R() - .5) * .004; }
    if (imp) for (let i = 0; i < 15; i++) { const g = ZONE[i] === imp.z ? 1.5 : .8; P[i * 3] -= imp.x * dt * g; P[i * 3 + 1] -= imp.y * dt * g; P[i * 3 + 2] -= imp.z2 * dt * g; } this.still = 0; this.sleep = false; this.air = 0; this.hits = [];
  }
  push(x, y, z, r, k, dt = 1 / 60) { for (let i = 0; i < 45; i += 3) { const d = hypot(this.W[i] - x, this.W[i + 1] - y, this.W[i + 2] - z); if (d < r) { const f = k * (1 - d / r) * dt / (d || 1); this.P[i] -= (this.W[i] - x) * f; this.P[i + 1] -= (this.W[i + 1] - y + .3) * f; this.P[i + 2] -= (this.W[i + 2] - z) * f; this.sleep = false; this.still = 0; } } }
  step(dt, world, o = {}) { // Верле + связи + столкновения
    if (this.sleep) return 0; const W = this.W, P = this.P, g = G * dt * dt, hits = []; let contact = false; const water = world.water;
    for (let i = 0; i < 45; i += 3) { const wet = W[i + 1] < water && W[i + 2] > 680.9 && W[i + 2] < 769.1, dr = wet ? .94 : .9985; const vx = (W[i] - P[i]) * dr, vy = (W[i + 1] - P[i + 1]) * dr, vz = (W[i + 2] - P[i + 2]) * dr; P[i] = W[i]; P[i + 1] = W[i + 1]; P[i + 2] = W[i + 2]; W[i] += vx + (o.ax || 0) * dt * dt; W[i + 1] += vy - (wet ? -g * .25 : g); W[i + 2] += vz + (o.az || 0) * dt * dt; if (wet) this.wet = 1; }
    if (o.tuck) for (const [a, b] of [[10, 1], [13, 1], [11, 0], [14, 0], [5, 10], [8, 13]]) this.pull(a, b, .34, .1);
    if (o.brace) for (const [a, b] of [[4, 2], [7, 2]]) this.pull(a, b, .26, .12);
    for (let it = 0; it < 5; it++) {
      for (let b = 0; b < BONES.length; b++) { const p = BONES[b][0] * 3, q = BONES[b][1] * 3, x = W[q] - W[p], y = W[q + 1] - W[p + 1], z = W[q + 2] - W[p + 2], d = sqrt(x * x + y * y + z * z) || 1e-5, k = (d - LEN[b]) / d * .5; W[p] += x * k; W[p + 1] += y * k; W[p + 2] += z * k; W[q] -= x * k; W[q + 1] -= y * k; W[q + 2] -= z * k; }
      for (const [a, b, m] of LIM) { const p = a * 3, q = b * 3, x = W[q] - W[p], y = W[q + 1] - W[p + 1], z = W[q + 2] - W[p + 2], d = sqrt(x * x + y * y + z * z) || 1e-5; if (d < m) { const k = (d - m) / d * .4; W[p] += x * k; W[p + 1] += y * k; W[p + 2] += z * k; W[q] -= x * k; W[q + 1] -= y * k; W[q + 2] -= z * k; } }
      if (it === 1 || it === 4) for (let i = 0; i < 15; i++) if (this.collide(i, world, dt, it === 4 ? hits : null)) contact = true;
    }
    let m = 0; for (const i of [0, 3, 6]) m = max(m, hypot(W[i] - P[i], W[i + 1] - P[i + 1], W[i + 2] - P[i + 2]) / dt); this.speed = m; this.still = m < .6 ? this.still + dt : 0; this.air = contact ? 0 : this.air + dt; this.contact = contact; this.hits = hits; return m;
  }
  pull(a, b, d0, k) { const W = this.W, p = a * 3, q = b * 3, x = W[q] - W[p], y = W[q + 1] - W[p + 1], z = W[q + 2] - W[p + 2], d = hypot(x, y, z) || 1, f = (d - d0) / d * k * .5; W[p] += x * f; W[p + 1] += y * f; W[p + 2] += z * f; W[q] -= x * f; W[q + 1] -= y * f; W[q + 2] -= z * f; }
  collide(i, w, dt, hits) {
    const W = this.W, P = this.P, k = i * 3, r = RAD[i]; let x = W[k], y = W[k + 1], z = W[k + 2], hit = false; const vx = (x - P[k]) / dt, vy = (y - P[k + 1]) / dt, vz = (z - P[k + 2]) / dt, C = w.city, B = C.b, fr = .35;
    const g = max(C.ground(x, z), C.wedgeY(x, z, P[k + 1] + .4)); if (y - r < g) { y = g + r; hit = true; if (hits && -vy > 2.5) hits.push({ i, v: -vy, s: w.surface(x, z), id: -1, x, y: g, z }); P[k + 1] = y + min(0, vy) * dt * .18 * -1; P[k] += (x - P[k]) * fr; P[k + 2] += (z - P[k + 2]) * fr; }
    for (const id of C.near(x - r, z - r, x + r, z + r)) { const q = id * 6; if (B[q + 1] >= y + r || B[q + 4] <= y - r) continue; const f = C.f[id]; if (f & 16) { W[k] = P[k] + (x - P[k]) * .93; continue; }
      const a = x - B[q] + r, b = B[q + 3] - x + r, c = y - B[q + 1] + r, d = B[q + 4] - y + r, e = z - B[q + 2] + r, h = B[q + 5] - z + r; let m = min(a, b, c, d, e, h); if (vy < -2 && P[k + 1] - r >= B[q + 4] - .02) m = d; const vn = m === a ? vx : m === b ? -vx : m === c ? vy : m === d ? -vy : m === e ? vz : -vz;
      if (hits && vn > 2.5) { hits.push({ i, v: vn, id, s: f & 4 ? w.softOf(id) : 1, x, y, z }); if (f & 4 && w.hitProp(C.ref[id], vn, 12, { x: vx, y: vy, z: vz }, 1)) { P[k] += (x - P[k]) * .35; continue; } }
      if (m === a) { x = B[q] - r; P[k] = x + max(0, vx) * dt * .2; } else if (m === b) { x = B[q + 3] + r; P[k] = x + min(0, vx) * dt * .2; } else if (m === c) { y = B[q + 1] - r; P[k + 1] = y; } else if (m === d) { y = B[q + 4] + r; P[k + 1] = y + min(0, vy) * dt * -.18; } else if (m === e) { z = B[q + 2] - r; P[k + 2] = z + max(0, vz) * dt * .2; } else { z = B[q + 5] + r; P[k + 2] = z + min(0, vz) * dt * .2; }
      if (m === d || m === c) { P[k] += (x - P[k]) * fr; P[k + 2] += (z - P[k + 2]) * fr; } else P[k + 1] += (y - P[k + 1]) * .1; hit = true; }
    W[k] = x; W[k + 1] = y; W[k + 2] = z; return hit;
  }
  vel(dt = 1 / 60) { return [(this.W[0] - this.P[0]) / dt, (this.W[1] - this.P[1]) / dt, (this.W[2] - this.P[2]) / dt]; }
  yaw() { const W = this.W, x = W[18] - W[9], z = W[20] - W[11]; return Math.atan2(z, -x); } // вперёд = перпендикуляр плечам
  relocal(x, y, z, yaw) { for (let i = 0; i < 15; i++) { const q = this.local([this.W[i * 3], this.W[i * 3 + 1], this.W[i * 3 + 2]], x, y, z, yaw); this.L[i * 3] = q[0]; this.L[i * 3 + 1] = q[1]; this.L[i * 3 + 2] = q[2]; } }
}
// ---------- травмы ----------
export const OUT = [[9, 0], [12, 1], [16, 2], [21, 3], [28, 4], [1e9, 5]]; // эффективная скорость → исход таблицы 1.2
export const outcome = v => OUT.find(o => v < o[0])[1];
export class Body {
  constructor() { this.z = Array.from({ length: 6 }, () => ({ hurt: 0, bleed: 0, splint: false, wrap: false, heal: 0 })); this.blood = 100; this.pain = 0; this.adr = 0; this.ko = 0; this.dead = false; this.log = []; }
  wound(z, k, src) { const q = this.z[z]; if (k === 3 && q.hurt === 3) q.bleed = max(q.bleed, 2); if (k >= q.hurt) { q.hurt = k; q.heal = [0, 2, 8, 36][k]; if (z === 0) q.heal = [0, 2, 6, 24][k]; q.splint = false; } this.pain = min(100, this.pain + [0, 10, 28, 55][k]); this.log.unshift({ z, k, src }); this.log.length = min(6, this.log.length); }
  cut(z, n) { const q = this.z[z]; q.bleed = max(q.bleed, n); q.wrap = false; q.heal = max(q.heal, 12); this.pain = min(100, this.pain + n * 8); }
  impact(z, v, src) { // v — эффективная скорость
    const o = outcome(v); if (!o) return 0; if (o === 1) this.wound(z, 1, src); else if (o === 2) this.wound(z, 2, src); else if (o === 3) { this.wound(z, 3, src); if (z === 0) this.ko = max(this.ko, 8); this.adr = 100; } else { this.wound(z, 3, src); this.wound(z >= 4 ? (z === 4 ? 5 : 4) : 1, o === 5 ? 3 : 2, src); this.cut(z, 2); if (o === 5) { this.wound(0, 3, src); this.dead = true; this.ko = 90; } else this.ko = max(this.ko, 12 + R() * 14); } return o;
  }
  get leg() { return max(this.z[4].hurt, this.z[5].hurt); } get legs3() { return this.z[4].hurt === 3 && this.z[5].hurt === 3; }
  speed() { if (this.adr > 0 && !this.legs3) return 9; if (this.legs3) return this.z[4].splint && this.z[5].splint ? 2.4 : .8; for (const i of [4, 5]) if (this.z[i].hurt === 3) return this.z[i].splint ? 3.5 : 2; let s = 10.5; if (this.leg === 2) s = this.z[4].wrap || this.z[5].wrap ? 8.4 : 7; else if (this.leg === 1) s = 10; return s * (this.blood < 70 ? .9 : 1); }
  grip() { let g = 100; for (const i of [2, 3]) if (this.z[i].hurt === 3) g = min(g, this.z[i].splint ? 50 : 35); else if (this.z[i].hurt === 2) g = min(g, 75); return g; }
  jump() { return this.adr > 0 ? 1 : this.leg === 3 ? .4 : this.leg === 2 ? .8 : 1; }
  limpSide() { const a = this.z[4], b = this.z[5], q = s => s.hurt === 3 ? 1 : s.hurt === 2 ? .6 : 0; return this.adr > 0 ? 0 : q(b) - q(a); }
  bad() { return this.z.some(q => q.hurt > 1 || q.bleed) || this.blood < 85; }
  update(dt, sleep = 1) { // игровой час = 2 минуты
    const h = dt / 120 * sleep; for (const q of this.z) { if (q.bleed) this.blood -= [0, .15, .5, 1.4][q.bleed] * dt * (sleep > 1 ? 0 : 1); if (q.heal > 0 && !q.bleed) { q.heal -= h; if (q.heal <= 0) { q.hurt = 0; q.splint = q.wrap = false; } } }
    if (!this.z.some(q => q.bleed)) this.blood = min(100, this.blood + h * 6); if (this.adr > 0) { this.adr -= dt * 7; if (this.adr <= 0) { this.adr = 0; this.pain = min(100, this.pain * 1.25); } } this.pain = max(this.z.some(q => q.hurt === 3 && !q.splint) ? 22 : 0, this.pain - dt * .5 * sleep); if (this.blood < 40 && this.ko <= 0) this.ko = 20; if (this.blood < 15) this.dead = true; this.blood = max(0, this.blood);
  }
  treat(k) { if (k === 'bandage') { const q = this.z.filter(q => q.bleed && q.bleed < 3)[0]; if (q) { q.bleed = 0; q.wrap = true; return true; } const s = this.z.filter(q => q.hurt === 2 && !q.wrap)[0]; if (s) { s.wrap = true; return true; } } if (k === 'turn') { const q = this.z.find(q => q.bleed === 3) || this.z.find(q => q.bleed); if (q) { q.bleed = 0; q.wrap = true; return true; } } if (k === 'splint') { const q = this.z.find((q, i) => i > 1 && q.hurt === 3 && !q.splint); if (q) { q.splint = true; this.pain *= .6; return true; } } return false; }
  hospital(full) { for (const q of this.z) { q.bleed = 0; if (q.hurt === 3) { q.splint = true; q.heal = min(q.heal, 12); } else if (q.hurt) { q.wrap = true; q.heal = min(q.heal, 2); } if (full) { q.hurt = 0; q.heal = 0; q.splint = q.wrap = false; } } this.blood = 100; this.pain = 5; this.ko = 0; this.dead = false; this.adr = 0; }
}
