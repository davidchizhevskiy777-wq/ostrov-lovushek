
/* ---------- 06. Предметы на крышах: у каждого видимая геометрия и точный коллайдер ----------
   SB — ближний мир, FB — дальний город, DB — мелочь, которая гаснет с расстоянием */
const SB = new Batch(130), FB = new Batch(400), DB = new Batch(56);
const COL = [], RECTS = [], CPS = [], BOUNCERS = [], FANS = [], BOATS = [], STEAM = [], BLINK = [], BARS = [];
let RF = null;                         // границы текущей крыши (для контактных теней)
const LR = mulberry(2024), lr = (a, b) => a + (b - a) * LR();

/* Коллайдеры — осевые параллелепипеды с теми же границами, что и видимая геометрия */
function addCol(x0, x1, y0, y1, z0, z1, o) { const c = { x0, x1, y0, y1, z0, z1, surf: 'c', stamp: 0, ...o }; COL.push(c); return c; }

/* Локальная рамка участка: r — вправо, f — вперёд, h — курс (0 север, 1 восток, 2 юг, 3 запад) */
function frame(ox, oz, h) {
  const F = [[0, -1], [1, 0], [0, 1], [-1, 0]][h], R = [[1, 0], [0, 1], [-1, 0], [0, -1]][h];
  const T = {
    h, F, R, yaw: -h * PI / 2,
    pt: (r, f) => [ox + R[0] * r + F[0] * f, oz + R[1] * r + F[1] * f],
    ext: (r0, r1, f0, f1) => { const a = T.pt(r0, f0), b = T.pt(r1, f1); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; },
    face: s => { const k = s === 'f' || s === 'r' ? 1 : -1, v = s === 'f' || s === 'b' ? F : R, x = v[0] * k, z = v[1] * k; return x > 0 ? 'px' : x < 0 ? 'nx' : z > 0 ? 'pz' : 'nz'; },
    v: (r, y, f) => { const p = T.pt(r, f); return V3(p[0], y, p[1]); }
  };
  return T;
}
function vis(T, mat, r0, r1, y0, y1, f0, f1, o) { const e = T.ext(r0, r1, f0, f1); SB.box(mat, e[0], e[1], y0, y1, e[2], e[3], o); }
function visD(T, mat, r0, r1, y0, y1, f0, f1, o) { const e = T.ext(r0, r1, f0, f1); DB.box(mat, e[0], e[1], y0, y1, e[2], e[3], o); }
function hit(T, r0, r1, y0, y1, f0, f1, o) { const e = T.ext(r0, r1, f0, f1); return addCol(e[0], e[1], y0, y1, e[2], e[3], o); }
function solid(T, mat, r0, r1, y0, y1, f0, f1, o, c) { vis(T, mat, r0, r1, y0, y1, f0, f1, o); return hit(T, r0, r1, y0, y1, f0, f1, c); }

function skirt(T, r0, r1, f0, f1, y, w = 0.6, a = 0.55) {
  const e = T.ext(r0, r1, f0, f1), g = RF || [-1e9, 1e9, -1e9, 1e9], b = SB.buf('ao', (e[0] + e[1]) / 2, (e[2] + e[3]) / 2), s = b.p.length / 3, Y = y + 0.042;
  const X0 = Math.max(e[0] - w, g[0]), X1 = Math.min(e[1] + w, g[1]), Z0 = Math.max(e[2] - w, g[2]), Z1 = Math.min(e[3] + w, g[3]);
  for (const [x, z, k] of [[e[0], e[2], a], [e[1], e[2], a], [e[1], e[3], a], [e[0], e[3], a], [X0, Z0, 0], [X1, Z0, 0], [X1, Z1, 0], [X0, Z1, 0]]) { b.p.push(x, Y, z); b.n.push(0, 1, 0); b.u.push(0, 0); b.c.push(1, 1, 1, k); }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.i.push(s + i, s + 4 + j, s + 4 + i, s + i, s + j, s + 4 + j); }
}
function decal(T, k, r, f, y, w, l) { // верх рисунка смотрит вперёд
  const o = T.pt(r - w / 2, f - l / 2); SB.quad('decal', o[0], y + 0.055, o[1], T.R[0], 0, T.R[1], T.F[0], 0, T.F[1], 0, 1, 0, w, l, decRect(k));
}
/* Край для прыжка: оранжевая линия и белые штрихи перед ней — контраст виден с разбега */
function edge(T, r0, r1, f, y) { decal(T, 'line', (r0 + r1) / 2, f - .42, y, r1 - r0, .34); const n = Math.max(2, Math.round((r1 - r0) / 2.6)); for (let i = 0; i < n; i++) decal(T, 'stripe', lerp(r0, r1, (i + .5) / n), f - 1.0, y, 1.1, .26); }
/* Наклейка на стену: side — куда смотрит стена, at — координата вдоль неё, w0 — плоскость стены */
function wallDecal(T, side, at, w0, y, w, h, k) {
  const fr = side === 'f' || side === 'b', s = side === 'f' || side === 'r' ? 1 : -1, off = .05 * s, p = fr ? T.pt(at, w0 + off) : T.pt(w0 + off, at), N = fr ? [T.F[0] * s, T.F[1] * s] : [T.R[0] * s, T.R[1] * s], X = [N[1], -N[0]];
  DB.quad('decal', p[0] - X[0] * w / 2, y - h / 2, p[1] - X[1] * w / 2, X[0], 0, X[1], 0, 1, 0, N[0], 0, N[1], w, h, decRect(k));
}
function pud(T, r, f, y, a, b) { const p = T.pt(r, f), v = T.h % 2; PUD.push({ x: p[0], z: p[1], y: y + .072, a: v ? b : a, b: v ? a : b }); }

function parapet(T, r0, r1, f0, f1, y, h) {
  vis(T, 'trim', r0 + .04, r1 - .04, y, y + h - .09, f0 + .04, f1 - .04, { only: SIDES });
  vis(T, 'trim', r0, r1, y + h - .09, y + h, f0, f1, { tint: [.82, .8, .78] });
  hit(T, r0, r1, y, y + h, f0, f1); skirt(T, r0, r1, f0, f1, y, .4, .4);
}
/* Здание: корпус с фасадом, плита-карниз с выносом, крыша, парапеты. Плоскости нигде не совпадают */
function bld(T, r0, r1, f0, f1, top, o = {}) {
  const ov = o.ov ?? .12, e = T.ext(r0, r1, f0, f1), s = T.ext(r0 - ov, r1 + ov, f0 - ov, f1 + ov), base = o.base ?? -1, tint = o.tint || WHITE;
  SB.box(o.st || 'brick', e[0], e[1], base, top - .6, e[2], e[3], { only: o.sides ? o.sides.map(T.face) : SIDES, tint, top: top - .6, seed: COL.length });
  SB.box('trim', s[0], s[1], top - .6, top, s[2], s[3], { only: ov ? [...SIDES, 'ny'] : SIDES, tint: o.trim || WHITE });
  SB.box(o.roof || 'roofA', s[0], s[1], top - .6, top, s[2], s[3], { only: ['py'], tint: o.rt || WHITE });
  addCol(e[0], e[1], base, top - .6, e[2], e[3], { surf: o.surf || 'c' }); addCol(s[0], s[1], top - .6, top, s[2], s[3], {});
  if (o.belts !== false) for (let y = top - 7.4; y > 8; y -= 10.2) SB.box('trim', e[0] - .1, e[1] + .1, y, y + .28, e[2] - .1, e[3] + .1, {});
  RECTS.push([...e, top]); RF = s;
  const P = o.par || {}, t = .34, L = v => typeof v === 'number' ? null : v;
  for (const k of ['l', 'r']) if (P[k]) { const a = k === 'l' ? r0 - ov : r1 + ov - t; for (const [q0, q1, h] of L(P[k]) || [[f0 - ov, f1 + ov, P[k]]]) parapet(T, a, a + t, q0, q1, top, h); }
  for (const k of ['b', 'f']) if (P[k]) { const a = k === 'b' ? f0 - ov : f1 + ov - t; for (const [q0, q1, h] of L(P[k]) || [[r0 - ov + (P.l ? t : 0), r1 + ov - (P.r ? t : 0), P[k]]]) parapet(T, q0, q1, a, a + t, top, h); }
  return s;
}

/* --- Предметы на крышах --- */
function duct(T, r0, r1, f0, f1, y, h) {
  vis(T, 'metal', r0, r1, y, y + h, f0, f1, { only: NOBOT }); hit(T, r0, r1, y, y + h, f0, f1, { surf: 'm' });
  const lr_ = r1 - r0 > f1 - f0, n = Math.max(1, Math.round((lr_ ? r1 - r0 : f1 - f0) / 1.9)), k = .035;
  for (let i = 0; i <= n; i++) { const t = i / n; if (lr_) { const r = lerp(r0 + .1, r1 - .1, t); visD(T, 'steel', r - .035, r + .035, y, y + h + k, f0 - k, f1 + k, { only: NOBOT }); } else { const f = lerp(f0 + .1, f1 - .1, t); visD(T, 'steel', r0 - k, r1 + k, y, y + h + k, f - .035, f + .035, { only: NOBOT }); } }
  if (h > .7 && (lr_ ? r1 - r0 : f1 - f0) > 3) wallDecal(T, lr_ ? 'b' : 'l', lr_ ? r0 + .9 : f0 + .9, lr_ ? f0 : r0, y + h * .56, .76, .38, 'tag');
  skirt(T, r0, r1, f0, f1, y);
}
function ac(T, r0, r1, f0, f1, y, h, tint = WHITE) {
  const e = T.ext(r0, r1, f0, f1), rc = signRect('louv'), fr = signRect('fan'), w = e[1] - e[0], l = e[3] - e[2], n = Math.max(1, Math.round(Math.max(w, l) / Math.min(w, l)));
  SB.box('sign', e[0], e[1], y + .14, y + h, e[2], e[3], { only: SIDES, rect: rc, tint });
  for (let i = 0; i < n; i++) w >= l ? SB.box('sign', lerp(e[0], e[1], i / n), lerp(e[0], e[1], (i + 1) / n), y + .2, y + h, e[2], e[3], { only: ['py'], rect: fr, tint }) : SB.box('sign', e[0], e[1], y + .2, y + h, lerp(e[2], e[3], i / n), lerp(e[2], e[3], (i + 1) / n), { only: ['py'], rect: fr, tint });
  SB.box('steel', e[0] + .08, e[1] - .08, y, y + .14, e[2] + .08, e[3] - .08, { only: SIDES, tint: [.4, .4, .42] });
  addCol(e[0], e[1], y, y + h, e[2], e[3], { surf: 'm' }); skirt(T, r0, r1, f0, f1, y);
  const c = .05; for (const [x, z] of [[e[0], e[2]], [e[1], e[2]], [e[1], e[3]], [e[0], e[3]]]) DB.box('steel', x - c, x + c, y + .1, y + h + .02, z - c, z + c, { only: NOBOT, tint: [.8, .82, .85] }); // уголки корпуса
  if (h > .9) { wallDecal(T, 'b', r0 + .4, f0, y + h * .7, .3, .3, 'volt'); wallDecal(T, 'l', f0 + .45, r0, y + h * .7, .3, .3, 'fire'); }
}
function crate(T, r0, r1, f0, f1, y, h) { vis(T, 'sign', r0, r1, y, y + h, f0, f1, { only: SIDES, rect: signRect('pal') }); vis(T, 'wood', r0, r1, y, y + h, f0, f1, { only: ['py'] }); hit(T, r0, r1, y, y + h, f0, f1, { surf: 'w' }); skirt(T, r0, r1, f0, f1, y); }
/* Низкая балка: подкат снизу или зацеп сверху */
function lowbar(T, r0, r1, f, y, clear = 1.12) {
  const b = y + clear, t = y + 1.86, d = .28, n = Math.max(1, Math.round((r1 - r0) / 5.6));
  for (let i = 0; i < n; i++) vis(T, 'sign', lerp(r0, r1, i / n), lerp(r0, r1, (i + 1) / n), b, t, f - d, f + d, { only: [T.face('f'), T.face('b')], rect: signRect('haz') });
  vis(T, 'steel', r0, r1, b, t, f - d, f + d, { only: ['py', 'ny', T.face('l'), T.face('r')], tint: [.5, .5, .52] });
  const bar = hit(T, r0, r1, b, t, f - d, f + d, { surf: 'm', bar: 1 }); BARS.push(bar);
  for (const r of [r0 - .32, r1]) { solid(T, 'hot', r, r + .32, y, t + .12, f - .2, f + .2, { only: NOBOT }, { surf: 'm' }); skirt(T, r, r + .32, f - .2, f + .2, y, .4); }
  decal(T, 'arrow', (r0 + r1) / 2, f - 4.2, y, 2.2, 2.2);
}
function railing(T, r0, r1, f0, f1, y, h = 1.02) { // вдоль r (f0≈f1) или вдоль f (r0≈r1)
  const along = r1 - r0 > f1 - f0, L = along ? r1 - r0 : f1 - f0, n = Math.max(1, Math.round(L / 1.6)), rm = (r0 + r1) / 2, fm = (f0 + f1) / 2, at = t => along ? [lerp(r0 + .05, r1 - .05, t), fm] : [rm, lerp(f0 + .05, f1 - .05, t)];
  for (let i = 0; i <= n; i++) { const p = at(i / n); DB.rod('steel', T.v(p[0], y, p[1]), T.v(p[0], y + h - .04, p[1]), .035); }
  for (const [k, r] of [[h - .045, .045], [h * .52, .028]]) { const a = at(0), b = at(1); SB.rod(k > .9 ? 'hot' : 'steel', T.v(a[0], y + k, a[1]), T.v(b[0], y + k, b[1]), r, WHITE, 8); }
  along ? hit(T, r0, r1, y, y + h, fm - .06, fm + .06, { surf: 'm' }) : hit(T, rm - .06, rm + .06, y, y + h, f0, f1, { surf: 'm' });
}
function skylight(T, r0, r1, f0, f1, y, h) {
  vis(T, 'trim', r0, r1, y, y + .32, f0, f1, { only: NOBOT }); vis(T, 'glass', r0 + .07, r1 - .07, y + .32, y + h, f0 + .07, f1 - .07, { only: NOBOT, tint: [1.1, 1.1, 1.1] });
  hit(T, r0, r1, y, y + h, f0, f1, { surf: 'g' }); skirt(T, r0, r1, f0, f1, y);
  const nr = Math.max(1, Math.round((r1 - r0) / 1.3)), nf = Math.max(1, Math.round((f1 - f0) / 1.3)), k = .03, H = y + h + .035;
  for (let i = 0; i <= nr; i++) { const r = lerp(r0 + .1, r1 - .1, i / nr); visD(T, 'steel', r - k, r + k, y + h - .02, H, f0 + .04, f1 - .04, { tint: [.5, .52, .56] }); }
  for (let i = 0; i <= nf; i++) { const f = lerp(f0 + .1, f1 - .1, i / nf); visD(T, 'steel', r0 + .03, r1 - .03, y + h - .015, H + .006, f - k, f + k, { tint: [.5, .52, .56] }); }
}
function stairhouse(T, r0, r1, f0, f1, y, h, side = 'f', o = {}) {
  vis(T, o.st || 'brickP', r0, r1, y, y + h - .3, f0, f1, { only: SIDES, tint: o.tint }); hit(T, r0, r1, y, y + h - .3, f0, f1);
  solid(T, 'trim', r0 - .16, r1 + .16, y + h - .3, y + h, f0 - .16, f1 + .16, {}); skirt(T, r0, r1, f0, f1, y, .9, .6);
  const rm = (r0 + r1) / 2, fm = (f0 + f1) / 2, w = .62, d = .07;
  const q = side === 'f' ? [rm - w, rm + w, f1, f1 + d] : side === 'b' ? [rm - w, rm + w, f0 - d, f0] : side === 'r' ? [r1, r1 + d, fm - w, fm + w] : [r0 - d, r0, fm - w, fm + w];
  vis(T, 'sign', q[0], q[1], y, y + 2.15, q[2], q[3], { only: [T.face(side)], rect: signRect('door') }); vis(T, 'steel', q[0], q[1], y, y + 2.15, q[2], q[3], { only: ['py', ...SIDES.filter(s => s !== T.face(side))], tint: [.5, .5, .5] });
  const k = side === 'f' || side === 'b' ? [rm - .3, rm + .3, side === 'f' ? f1 : f0 - .2, side === 'f' ? f1 + .2 : f0] : [side === 'r' ? r1 : r0 - .2, side === 'r' ? r1 + .2 : r0, fm - .3, fm + .3];
  vis(T, 'lamp', k[0], k[1], y + 2.32, y + 2.44, k[2], k[3]);
}
function waterTower(T, r, f, y, s = 1) {
  const [x, z] = T.pt(r, f), R = 1.5 * s, H = 2.6 * s, b = y + 2.5 * s, g = R * .72;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { SB.box('steel', x + i * g - .09, x + i * g + .09, y, b, z + j * g - .09, z + j * g + .09, { only: SIDES, tint: [.45, .4, .38] }); addCol(x + i * g - .09, x + i * g + .09, y, b, z + j * g - .09, z + j * g + .09, { surf: 'm' }); }
  for (const [a, c, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { DB.rod('steel', V3(x + a * g, y + .3, z + c * g), V3(x + d * g, b - .2, z + e * g), .03, [.45, .4, .38]); DB.rod('steel', V3(x + d * g, y + .3, z + e * g), V3(x + a * g, b - .2, z + c * g), .03, [.45, .4, .38]); }
  SB.box('wood', x - R * .98, x + R * .98, b, b + .16, z - R * .98, z + R * .98, { tint: [.6, .55, .5] });
  SB.cyl('wood', x, b + .16, b + .16 + H, z, R, R * .95, { seg: 20 });
  for (const k of [.12, .38, .64, .9]) SB.cyl('steel', x, b + .16 + H * k, b + .22 + H * k, z, R * 1.02, R * 1.02, { seg: 20, tint: [.4, .36, .34] });
  SB.cyl('steel', x, b + .16 + H, b + .16 + H + 1.0 * s, z, R * 1.1, .05, { seg: 20, tint: [.55, .36, .3] });
  for (const [i, j] of [[.93, .38], [.71, .71], [.38, .93]]) addCol(x - R * i, x + R * i, b, b + .16 + H, z - R * j, z + R * j, { surf: 'w' });
  for (const k of [-.2, .2]) DB.rod('steel', V3(x + k, y + .1, z + R + .08), V3(x + k, b + .16 + H, z + R + .08), .022, [.5, .46, .44], 4); for (let q = y + .4; q < b + H; q += .36) DB.rod('steel', V3(x - .2, q, z + R + .08), V3(x + .2, q, z + R + .08), .014, [.5, .46, .44], 4);
  skirt(T, r - g, r + g, f - g, f + g, y, .9, .35);
}
function chimney(T, r0, r1, f0, f1, y, h) {
  solid(T, 'brickP', r0, r1, y, y + h, f0, f1, { only: SIDES }); solid(T, 'trim', r0 - .1, r1 + .1, y + h, y + h + .2, f0 - .1, f1 + .1, {}); skirt(T, r0, r1, f0, f1, y);
  const p = T.pt((r0 + r1) / 2, (f0 + f1) / 2); SB.cyl('steel', p[0], y + h + .2, y + h + .75, p[1], .2, .2, { tint: [.4, .3, .28] }); addCol(p[0] - .17, p[0] + .17, y + h + .2, y + h + .75, p[1] - .17, p[1] + .17, { surf: 'm' }); STEAM.push(V3(p[0], y + h + .8, p[1]));
}
function vent(T, r, f, y) {
  const [x, z] = T.pt(r, f); SB.cyl('metal', x, y, y + .7, z, .24, .24, { seg: 12 }); addCol(x - .22, x + .22, y, y + 1.16, z - .22, z + .22, { surf: 'm' }); skirt(T, r - .24, r + .24, f - .24, f + .24, y, .4);
  FANS.push({ x, y: y + .7, z, s: lr(3, 7) });
}
function mast(T, r, f, y, h) {
  const p = T.v(r, y, f), t = [.62, .6, .6]; SB.rod('steel', p, V3(p.x, y + h, p.z), .06, t, 8); addCol(p.x - .06, p.x + .06, y, y + h, p.z - .06, p.z + .06, { surf: 'm' });
  for (let i = 0; i < 4; i++) { const k = y + h * (.55 + i * .11), l = .85 - i * .15; DB.rod('steel', V3(p.x - l, k, p.z), V3(p.x + l, k, p.z), .022, t, 5); for (const q of [-1, -.4, .4, 1]) DB.rod('steel', V3(p.x + l * q, k, p.z - .22), V3(p.x + l * q, k, p.z + .22), .014, t, 4); }
  SB.box('beacon', p.x - .08, p.x + .08, y + h, y + h + .16, p.z - .08, p.z + .08); BLINK.push(V3(p.x, y + h + .1, p.z));
}
function planter(T, r0, r1, f0, f1, y, h = .55) {
  vis(T, 'trim', r0, r1, y, y + h, f0, f1, { only: SIDES, tint: [.7, .66, .62] }); vis(T, 'flat', r0, r1, y, y + h, f0, f1, { only: ['py'], tint: [.1, .07, .05] }); hit(T, r0, r1, y, y + h, f0, f1); skirt(T, r0, r1, f0, f1, y);
  const g = planter.g || (planter.g = new THREE.IcosahedronGeometry(1, 1)), n = Math.round((r1 - r0) * (f1 - f0) * 2.4);
  for (let i = 0; i < n; i++) { const p = T.pt(lr(r0 + .25, r1 - .25), lr(f0 + .25, f1 - .25)), s = lr(.18, .36), k = lr(.7, 1.3); _m.makeScale(s, s * lr(.8, 1.3), s).setPosition(p[0], y + h + s * .45, p[1]); DB.geo('leaf', g, _m, [k, k * lr(.85, 1.15), k * .8]); }
}
/* Билборд: одна коробка, лицевая грань сразу текстурная — накладывать нечего */
function billboard(T, side, r0, r1, y0, y1, f0, f1, ad, o = {}) {
  const fc = T.face(side), band = o.chev === false ? 0 : 1.5, back = side === 'l' ? 'r' : side === 'r' ? 'l' : side === 'f' ? 'b' : 'f', long = side === 'l' || side === 'r' ? f1 - f0 : r1 - r0;
  if (band) { const n = Math.max(1, Math.round(long / 12)); for (let i = 0; i < n; i++) side === 'l' || side === 'r' ? vis(T, 'sign', r0, r1, y0, y0 + band, lerp(f0, f1, i / n), lerp(f0, f1, (i + 1) / n), { only: [fc], rect: signRect('chev', side === 'l') }) : vis(T, 'sign', lerp(r0, r1, i / n), lerp(r0, r1, (i + 1) / n), y0, y0 + band, f0, f1, { only: [fc], rect: signRect('chev') }); }
  vis(T, 'sign', r0, r1, y0 + band, y1, f0, f1, { only: [fc], rect: signRect(ad) });
  vis(T, 'steel', r0, r1, y0, y1, f0, f1, { only: ALLF.filter(f => f !== fc), tint: [.34, .35, .38] }); hit(T, r0, r1, y0, y1, f0, f1, { surf: 'm' });
  const n = Math.max(2, Math.round(long / 4.5)), d = .3;
  for (let i = 0; i <= n; i++) {
    const t = i / n; let q;
    if (side === 'l' || side === 'r') { const f = lerp(f0 + .3, f1 - .3, t); q = back === 'r' ? [r1, r1 + d, f - .14, f + .14] : [r0 - d, r0, f - .14, f + .14]; } else { const r = lerp(r0 + .3, r1 - .3, t); q = back === 'f' ? [r - .14, r + .14, f1, f1 + d] : [r - .14, r + .14, f0 - d, f0]; }
    solid(T, 'steel', q[0], q[1], o.foot ?? y0, y1 - .3, q[2], q[3], { tint: [.42, .4, .4] }, { surf: 'm' });
  }
}
/* Пружинящий козырёк */
function awning(T, r0, r1, f0, f1, y, wall, o = {}) {
  const e = T.ext(r0, r1, f0, f1), cx = (e[0] + e[1]) / 2, cz = (e[2] + e[3]) / 2, w = (e[1] - e[0]) / 2, l = (e[3] - e[2]) / 2, B = new Batch(1e6), g = new THREE.Group();
  B.box('sign', -w, w, -.16, 0, -l, l, { only: ['py'], rect: signRect(o.pad ? 'pad' : 'awn') }); B.box('hot', -w, w, -.16, 0, -l, l, { only: [...SIDES, 'ny'], tint: o.pad ? [.5, .5, .5] : WHITE });
  B.box('steel', -w + .1, w - .1, -.3, -.16, -l + .1, -l + .22, { tint: [.4, .4, .4] }); B.box('steel', -w + .1, w - .1, -.3, -.16, l - .22, l - .1, { tint: [.4, .4, .4] });
  B.build(g, { dynamic: 1 }); g.position.set(cx, y, cz); scene.add(g);
  const b = { g, y, cx, cz, d: 0, v: 0, tv: 0, ax: 0, az: 0, wall: wall ? T.face(wall) : null }; BOUNCERS.push(b);
  b.col = addCol(e[0], e[1], y - .16, y, e[2], e[3], { surf: 'a', bounce: o.v || 15.2, ref: b }); b.sync = () => { b.col.y1 = y + b.d; b.col.y0 = b.col.y1 - .16; };
  if (wall) for (const k of [.12, .88]) { const n = { px: [1, 0], nx: [-1, 0], pz: [0, 1], nz: [0, -1] }[b.wall], a = n[0] ? V3(cx + n[0] * w, y - 1.25, lerp(e[2], e[3], k)) : V3(lerp(e[0], e[1], k), y - 1.25, cz + n[1] * l), c = n[0] ? V3(cx - n[0] * (w - .3), y - .32, a.z) : V3(a.x, y - .32, cz - n[1] * (l - .3)); SB.rod('steel', a, c, .045); }
  if (o.post != null) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + i * (w - .25), z = cz + j * (l - .25); solidW('steel', x - .12, x + .12, o.post, y - .42, z - .12, z + .12); }
}
function solidW(mat, x0, x1, y0, y1, z0, z1, o, c) { SB.box(mat, x0, x1, y0, y1, z0, z1, o); return addCol(x0, x1, y0, y1, z0, z1, { surf: 'm', ...c }); }
/* Вывеска или блок на стене, на который можно забраться */
function ledge(T, r0, r1, f0, f1, y0, y1, k = 's1') {
  if (k === 'ac') { const e = T.ext(r0, r1, f0, f1); SB.box('sign', e[0], e[1], y0, y1, e[2], e[3], { only: SIDES, rect: signRect('louv') }); SB.box('metal', e[0], e[1], y0, y1, e[2], e[3], { only: ['py', 'ny'] }); addCol(e[0], e[1], y0, y1, e[2], e[3], { surf: 'm' }); return; }
  vis(T, 'sign', r0, r1, y0, y1, f0, f1, { only: SIDES, rect: signRect(k) }); vis(T, 'hot', r0, r1, y0, y1, f0, f1, { only: ['py', 'ny'] }); hit(T, r0, r1, y0, y1, f0, f1, { surf: 'm' });
}
/* Стальной мост-ферма */
function bridge(T, r0, r1, f0, f1, y, o = {}) {
  solid(T, 'metal', r0, r1, y - .28, y, f0, f1, { tint: [.62, .6, .58] }, { surf: 'm' });
  const n = Math.max(1, Math.round((f1 - f0) / 3.2)), D = o.depth || 1.7, c = [.72, .34, .24];
  for (const r of [r0 + .12, r1 - .12]) {
    SB.rod('steel', T.v(r, y - D, f0 + .5), T.v(r, y - D, f1 - .5), .08, c);
    for (let i = 0; i < n; i++) { const a = lerp(f0 + .3, f1 - .3, i / n), b = lerp(f0 + .3, f1 - .3, (i + 1) / n), m = (a + b) / 2; SB.rod('steel', T.v(r, y - .3, a), T.v(r, y - D, m), .055, c); SB.rod('steel', T.v(r, y - D, m), T.v(r, y - .3, b), .055, c); }
  }
  for (let i = 0; i <= n; i++) { const f = lerp(f0 + .5, f1 - .5, i / n); SB.rod('steel', T.v(r0 + .12, y - D, f), T.v(r1 - .12, y - D, f), .045, c); }
}
function pier(T, r, f, y1, s = .55) { const p = T.pt(r, f); solidW('trim', p[0] - s, p[0] + s, -1, y1, p[1] - s, p[1] + s, { only: SIDES }, { surf: 'c' }); solidW('trim', p[0] - s - .7, p[0] + s + .7, -1, 1.7, p[1] - s - .7, p[1] + s + .7, {}, { surf: 'c' }); }
function vsign(T, side, r, f0, f1, y0, y1, k) { // вертикальный неон на стене, выше зоны бега
  const d = .5, a = side === 'l' ? [r, r + d] : [r - d, r]; solid(T, 'steel', a[0], a[1], y0, y1, f0, f1, { only: ['py', 'ny', T.face('f'), T.face('b')], tint: [.25, .26, .3] }, { surf: 'm' });
  vis(T, 'sign', a[0], a[1], y0, y1, f0, f1, { only: [T.face('l'), T.face('r')].slice(side === 'l' ? 1 : 0, side === 'l' ? 2 : 1), rect: signRect(k) });
  vis(T, 'sign', a[0] - (side === 'l' ? -d : 1.2), a[1] + (side === 'l' ? 1.2 : -d), y0 + .4, y1 - .4, f0 - .24, f0 - .06, { only: [T.face('b'), T.face('f')], rect: signRect(k) }); hit(T, a[0] - (side === 'l' ? -d : 1.2), a[1] + (side === 'l' ? 1.2 : -d), y0 + .4, y1 - .4, f0 - .24, f0 - .06, { surf: 'm' });
  vis(T, 'steel', a[0] - (side === 'l' ? -d : 1.2), a[1] + (side === 'l' ? 1.2 : -d), y0 + .4, y1 - .4, f0 - .24, f0 - .06, { only: ['py', 'ny', T.face('l'), T.face('r')], tint: [.25, .26, .3] });
}
/* low — нижняя крыша участка: упал заметно ниже неё, значит, возврат */
function checkpoint(T, r, f, y, roof, name, low) { const p = T.pt(r, f); CPS.push({ x: p[0], y, z: p[1], yaw: T.yaw, rect: roof, name, i: CPS.length, kill: low - 11, sky: y }); }

/* --- Новые предметы 2.0 --- */
function solar(T, r0, f0, y, nr, nf, hitOn = true) { // ряды панелей под наклоном на раме
  const w = 1.0, l = 1.62, a = .42, c = Math.cos(a) * l, h = Math.sin(a) * l;
  for (let j = 0; j < nf; j++) {
    const f = f0 + j * (c + .95), r1 = r0 + nr * (w + .04);
    for (let i = 0; i < nr; i++) { const o = T.pt(r0 + i * (w + .04), f); SB.quad('solar', o[0], y + .28, o[1], T.R[0], 0, T.R[1], T.F[0] * Math.cos(a), Math.sin(a), T.F[1] * Math.cos(a), -T.F[0] * Math.sin(a), Math.cos(a), -T.F[1] * Math.sin(a), w, l, [0, 0, 1, 1]); }
    const b0 = T.pt(r0, f + c); SB.quad('flat', T.pt(r1, f + c)[0], y + .22, T.pt(r1, f + c)[1], -T.R[0], 0, -T.R[1], 0, 1, 0, T.F[0], 0, T.F[1], r1 - r0, h + .06, [0, 0, 1, 1], [.32, .34, .38]);
    for (let i = 0; i <= nr; i += 2) { const r = Math.min(r1 - .06, r0 + i * (w + .04) + .06); DB.rod('steel', T.v(r, y, f + c - .08), T.v(r, y + .2 + h, f + c - .08), .025, WHITE, 5); DB.rod('steel', T.v(r, y, f + .1), T.v(r, y + .3, f + .1), .025, WHITE, 5); }
    if (hitOn) for (let q = 0; q < 3; q++) hit(T, r0, r1, y, y + .28 + h * (q + 1) / 3, f + c * q / 3, f + c * (q + 1) / 3, { surf: 'g' }); skirt(T, r0, r1, f, f + c, y, .5, .45);
  }
}
function dish(T, r, f, y, s = 1, side = 1) { // спутниковая тарелка; ставим вне линии бега
  const p = T.v(r, y, f), g = dish.g || (dish.g = new THREE.SphereGeometry(1, 18, 6, 0, TAU, 0, .62)), g2 = dish.g2 || (dish.g2 = (q => { q.scale(1, 1, 1); const i = q.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } const n = q.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); return q; })(g.clone()));
  SB.rod('steel', p, V3(p.x, y + 1.05 * s, p.z), .05 * s, [.8, .8, .84], 7); const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.0, side * .7, 0, 'YXZ')); m.premultiply(new THREE.Matrix4().makeScale(s * .95, s * .95, s * .95)); const c = V3(0, -.86, 0).applyMatrix4(m); m.setPosition(p.x + c.x, y + 1.2 * s + c.y, p.z + c.z);
  DB.geo('flat', g, m, [.93, .94, .95]); DB.geo('flat', g2, m, [.80, .82, .85]); addCol(p.x - .1, p.x + .1, y, y + 1.05 * s, p.z - .1, p.z + .1, { surf: 'm' });
}
function pipes(T, r0, r1, f, y, n = 3) { // пучок труб на опорах вдоль r
  for (let i = 0; i < n; i++) SB.rod('steel', T.v(r0, y + .24, f + i * .2), T.v(r1, y + .24, f + i * .2), .07, [[.9, .5, .3], [.8, .82, .86], [.55, .66, .72]][i % 3], 9);
  for (let r = r0 + .4; r < r1; r += 1.9) visD(T, 'steel', r - .05, r + .05, y, y + .165, f - .12, f + (n - 1) * .2 + .12, { only: NOBOT, tint: [.6, .6, .62] });
  hit(T, r0, r1, y, y + .31, f - .07, f + (n - 1) * .2 + .07, { surf: 'm' });
}
function fireEscape(T, side, w0, a0, a1, y0, y1) { // пожарная лестница на фасаде; украшение вне маршрута
  const s = side === 'r' ? 1 : -1, d = 1.15, lo = w0 + (s > 0 ? .06 : -d - .06), hi = lo + d, tn = [.34, .3, .3];
  for (let y = y0, k = 0; y < y1 - .5; y += 3.4, k++) {
    visD(T, 'steel', lo, hi, y, y + .07, a0, a1, { tint: tn }); const o = s > 0 ? hi - .04 : lo + .04; for (const h of [.5, 1.0]) DB.rod('steel', T.v(o, y + h, a0), T.v(o, y + h, a1), .022, tn, 4); for (const a of [a0 + .03, a1 - .03]) { DB.rod('steel', T.v(o, y, a), T.v(o, y + 1.0, a), .022, tn, 4); DB.rod('steel', T.v(w0 + s * .08, y + .05, a), T.v(o, y - .9 < y0 - 1.2 ? y0 : y, a), .02, tn, 4); }
    if (y + 3.4 < y1 - .5) for (const q of [.25, .8]) { const r = lerp(lo, hi, q), a = k % 2 ? a1 - .4 : a0 + .4, b = k % 2 ? a0 + .4 : a1 - .4; DB.rod('steel', T.v(r, y + .07, a), T.v(r, y + 3.4, b), .03, tn, 4); }
  }
}
function wallAC(T, side, w0, a, y) { const s = side === 'r' ? 1 : -1, r0 = s > 0 ? w0 + .06 : w0 - .5, e = T.ext(r0, r0 + .44, a, a + .9); DB.box('sign', e[0], e[1], y, y + .62, e[2], e[3], { only: SIDES, rect: signRect('louv') }); DB.box('flat', e[0], e[1], y, y + .62, e[2], e[3], { only: ['py', 'ny'], tint: [.8, .82, .84] }); }
function ladder(T, side, w0, a, y0, y1) { const s = side === 'r' || side === 'f' ? 1 : -1, fr = side === 'f' || side === 'b', o = w0 + s * .14, P3 = (q, y) => fr ? T.v(a + q, y, o) : T.v(o, y, a + q); for (const q of [-.22, .22]) DB.rod('steel', P3(q, y0), P3(q, y1 + .8), .024, [.9, .55, .3], 5); for (let y = y0 + .3; y < y1 + .5; y += .32) DB.rod('steel', P3(-.22, y), P3(.22, y), .016, [.9, .55, .3], 4); }
/* Неоновая трубка: цвет — в вершинах, пульсацию делает шейдер */
function tube(a, b, col, r = .035) { DB.rod('neon', a, b, r, col, 6); }
const NEON = { or: [1, .30, .10], cy: [.10, .85, .90], pk: [1, .16, .46], ye: [1, .70, .16], vi: [.48, .22, 1] };
/* Экраны с живой рекламой: один материал, кадры берёт из атласа вывесок */
const SCREENS = [];
function screenAd(T, side, r0, r1, y0, y1, f0, f1, seed) { const e = T.ext(r0, r1, f0, f1), B = SCREENS; B.push({ e, y0, y1, face: T.face(side), seed }); SB.box('steel', e[0], e[1], y0 - .18, y1 + .18, e[2], e[3], { only: ALLF.filter(q => q !== T.face(side)), tint: [.25, .26, .3] }); }
function buildScreens() {
  if (!SCREENS.length) return; const p = [], u = [], s = [], ix = [];
  for (const q of SCREENS) { const b = [q.e[0], q.e[1], q.y0, q.y1, q.e[2], q.e[3]], [ox, oy, oz, rx, ry, rz, ux, uy, uz, , , , w, h] = FACES[q.face](b), k = p.length / 3; p.push(ox, oy, oz, ox + rx * w, oy, oz + rz * w, ox + rx * w, oy + h, oz + rz * w, ox, oy + h, oz); u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) s.push(q.seed, w / h); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2)); g.setIndex(ix);
  const R = ['ad1', 'ad2', 'ad3', 'ad4'].map(k => `vec4(${signRect(k).map(v => v.toFixed(5)).join(',')})`);
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), vertexShader: 'attribute vec2 aS; varying vec2 vU, vS;\n#include <fog_pars_vertex>\nvoid main(){ vU=uv; vS=aS; vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `varying vec2 vU, vS; uniform sampler2D tMap; uniform float uTime;
      #include <common>
      #include <fog_pars_fragment>
      vec3 ad(float i, vec2 u){ vec4 r = i<0.5?${R[0]}:i<1.5?${R[1]}:i<2.5?${R[2]}:${R[3]}; return texture2D(tMap,mix(r.xy,r.zw,clamp(u,0.004,0.996))).rgb; }
      void main(){ float t = uTime/7.0+vS.x, i = floor(t), f = fract(t), w = smoothstep(0.90,1.0,f); vec2 u = vU; float row = floor(u.y*18.0);
        vec3 c = mix(ad(mod(i,4.0),u+vec2(0.0,w*0.2)), ad(mod(i+1.0,4.0),u), step(fract(row*0.618),w));
        vec2 px = fract(u*vec2(150.0*vS.y*0.5,150.0*0.5)); float fw = fwidth(u.y*75.0), dots = mix(smoothstep(0.62,0.30,length(px-0.5))*1.55,1.0,smoothstep(0.25,0.8,fw));
        gl_FragColor = vec4(c*dots*(1.25+0.10*sin(uTime*3.0-u.y*9.0)),1.0);
        #include <fog_fragment>
      }` });
  Object.assign(m.uniforms, { tMap: { value: M.sign.map }, uTime: U.time }); const mesh = new THREE.Mesh(g, m); scene.add(mesh);
}
/* Точка подсказки: показывается один раз на профиль, когда бегун подходит к ней впервые */
function hintAt(T, r, f, y, rad, id) { const p = T.pt(r, f); HSPOTS.push({ x: p[0], z: p[1], y, r: rad, id }); }
/* Площадка на опоре между крышами: безопасный путь короткими прыжками */
function islet(T, r0, r1, f0, f1, y) { solid(T, 'metal', r0, r1, y - .3, y, f0, f1, { tint: [.72, .70, .68] }, { surf: 'm' }); const p = T.pt((r0 + r1) / 2, (f0 + f1) / 2); solidW('trim', p[0] - .5, p[0] + .5, -1, y - .3, p[1] - .5, p[1] + .5, { only: SIDES }, { surf: 'c' }); const k = .06; vis(T, 'hot', r0 - k, r1 + k, y - .22, y - .1, f0 - k, f1 + k, { only: SIDES }); decal(T, 'arrow', (r0 + r1) / 2, (f0 + f1) / 2, y, 1.5, 1.5); }
