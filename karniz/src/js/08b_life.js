/* ===== Жизнь города 2.0: эстакада и поезд, стройки, паркинги, стеклянные переходы, колесо обозрения, башни у солнца ===== */
const HWY = { x: -70, w: 7.4, y: 20, z0: 196, z1: -760 }, RAIL = { z: -452, w: 2.7, y: 14, x0: -470, x1: 476 }, WHEEL = { x: -34, y: 31, z: -270, r: 24 };
/* Ориентиры: пара башен по обе стороны от солнца, если смотреть со стартовой крыши */
const TOWERS = [{ x: 106, z: -150, h: 158, w: 11.5, tw: .95, top: .66, sq: 3.2, st: 'glass' }, { x: 152, z: -108, h: 134, w: 10.5, tw: 0, top: .74, sq: 2, st: 'tower' }];
const BLOCKS = [];
/* Клетка сетки занята эстакадой, путями, колесом или ориентиром */
function reserved(x0, x1, z0, z1) {
  if (x0 < HWY.x + HWY.w + 3 && x1 > HWY.x - HWY.w - 3) return true; if (z0 < RAIL.z + RAIL.w + 2.4 && z1 > RAIL.z - RAIL.w - 2.4) return true;
  if (x0 < WHEEL.x + 34 && x1 > WHEEL.x - 34 && z0 < WHEEL.z + 26 && z1 > WHEEL.z - 16) return true;
  return TOWERS.some(t => x0 < t.x + 20 && x1 > t.x - 20 && z0 < t.z + 20 && z1 > t.z - 20);
}
const UBOX = new THREE.BoxGeometry(1, 1, 1), CARC = [[.88, .88, .9], [.08, .09, .11], [.52, .08, .06], [.10, .22, .42], [.36, .38, .42], [.86, .56, .10], [.05, .34, .36]];
/* Машина: кузов, кабина, колёса, фары. Колёса чуть шире кузова, поэтому грани не совпадают */
function carGeo(B, x, y, z, ry, col, glow, L = 4.3) {
  const p = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), at = (sx, sy, sz, px, py, pz, c) => { _m.makeScale(sx, sy, sz).setPosition(px, py, pz).premultiply(p); B.geo('flat', UBOX, _m, c); };
  at(1.78, .52, L, 0, .56, 0, col); at(1.52, .46, L * .50, 0, 1.05, .18, [.035, .045, .06]); at(1.40, .07, L * .42, 0, 1.315, .18, col); for (const k of [-1, 1]) at(1.86, .56, .60, 0, .30, k * L * .31, [.025, .025, .03]);
  for (const k of [-1, 1]) { at(.36, .13, .06, k * .62, .62, -L / 2 - .02, glow ? [7, 6.4, 5] : [.9, .9, .84]); at(.40, .11, .06, k * .60, .66, L / 2 + .02, glow ? [6, .35, .2] : [.6, .05, .03]); }
}
/* Поток транспорта: один вызов отрисовки, движение считает видеокарта */
function movers(build, list, ax, len) {
  const B = new Batch(1e6), h = new THREE.Group(); build(B); B.build(h, { dynamic: 1 }); const g = h.children[0].geometry, n = list.length, a = new Float32Array(n * 2);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .22 }), u = { uTime: U.time, uAx: { value: ax }, uL: { value: len } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec2 aM; uniform float uTime, uL; uniform vec3 uAx;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n mvPosition = instanceMatrix * mvPosition;\n#endif\nmvPosition.xyz += uAx * ( mod( aM.x + uTime * aM.y, uL ) - uL * 0.5 );\nmvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 kLit = max( vColor.rgb - 1.0, 0.0 ); diffuseColor.rgb = min( diffuseColor.rgb, vec3( 1.0 ) );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += kLit;'); };
  const im = new THREE.InstancedMesh(g, m, n), q = new THREE.Quaternion(), up = V3(0, 1, 0), one = V3(1, 1, 1), c = new THREE.Color();
  list.forEach((o, i) => { _m.compose(o.p, q.setFromAxisAngle(up, o.ry), one); im.setMatrixAt(i, _m); im.setColorAt(i, c.setRGB(...(o.c || WHITE))); a[i * 2] = o.o; a[i * 2 + 1] = o.v; });
  g.setAttribute('aM', new THREE.InstancedBufferAttribute(a, 2)); im.frustumCulled = false; im.layers.set(2); scene.add(im); return im;
}
function buildRoads() {
  const R = mulberry(88), D = [.70, .68, .67], as = [.17, .17, .185];
  /* эстакада на север: полотно, бортики, разметка, опоры, фонари */
  const { x, w, y } = HWY;
  for (let z = HWY.z0; z > HWY.z1; z -= 48) {
    const a = z - 48, b = z; FB.box('trim', x - w, x + w, y - 1.3, y, a, b, { only: ['px', 'nx', 'ny'], tint: D }); FB.box('flat', x - w, x + w, y - 1.3, y, a, b, { only: ['py'], tint: as });
    for (const k of [-1, 1]) { FB.box('trim', x + k * (w - .16) - .16, x + k * (w - .16) + .16, y, y + .95, a, b, { only: NOBOT, tint: [.86, .84, .82] }); FB.box('hot', x + k * (w - .16) - .2, x + k * (w - .16) + .2, y + .95, y + 1.05, a, b, {}); }
    FB.box('trim', x - .2, x + .2, y, y + .75, a, b, { only: NOBOT }); for (const k of [-1, 1]) for (let q = a; q < b; q += 8) FB.box('flat', x + k * 3.5 - .08, x + k * 3.5 + .08, y + .05, y + .07, q, q + 3.6, { only: ['py'], tint: [.85, .85, .82] });
    FB.box('trim', x - w * .82, x + w * .82, y - 2.5, y - 1.3, z - 25.2, z - 22.8, { tint: D }); FB.cyl('trim', x, -1, y - 2.5, z - 24, 1.35, 1.35, { seg: 12, tint: D });
    if (Math.abs(z + 664) > 40) for (const k of [-1, 1]) { const zz = z - 24 + k * 12, X = x + k * (w - .16); FB.rod('steel', V3(X, y + 1, zz), V3(X, y + 8.6, zz), .09, [.4, .42, .45], 5); FB.rod('steel', V3(X, y + 8.6, zz), V3(X - k * 2.6, y + 8.9, zz), .06, [.4, .42, .45], 5); FB.box('lamp', X - k * 2.6 - .5, X - k * 2.6 + .5, y + 8.74, y + 8.85, zz - .16, zz + .16); }
  }
  const len = HWY.z0 - HWY.z1, mid = (HWY.z0 + HWY.z1) / 2, cars = [], tr = []; for (const [lx, dir, v] of [[1.9, -1, 21], [5.2, -1, 15.5], [-1.9, 1, 22], [-5.2, 1, 16]]) { let o = R() * 20; while (o < len - 12) { const big = Math.abs(lx) > 4 && R() < .26; (big ? tr : cars).push({ p: V3(x + lx, y + .02, mid), ry: dir < 0 ? 0 : PI, c: CARC[R() * 7 | 0], o, v: dir * v }); o += (big ? 22 : 13) + R() * R() * 62; } }
  movers(B => carGeo(B, 0, 0, 0, 0, WHITE, true), cars, V3(0, 0, 1), len);
  movers(B => { B.box('flat', -1.2, 1.2, .95, 3.5, -2.6, 5.6, { tint: [.94, .94, .92] }); B.box('flat', -1.12, 1.12, .7, 2.9, -5.0, -2.8, {}); B.box('flat', -1.14, 1.14, 1.9, 2.6, -5.04, -3.6, { tint: [.04, .05, .07] }); B.box('flat', -1.0, 1.0, .5, .8, -4.9, 5.5, { tint: [.06, .06, .07] }); for (const z of [-4.2, 2.6, 4.2]) B.box('flat', -1.22, 1.22, .02, .9, z - .45, z + .45, { tint: [.03, .03, .035] }); for (const k of [-1, 1]) { B.box('flat', k * .8 - .2, k * .8 + .2, .95, 1.12, -5.08, -5.0, { tint: [7, 6.4, 5] }); B.box('flat', k * .9 - .16, k * .9 + .16, .98, 1.14, 5.6, 5.66, { tint: [6, .35, .2] }); } }, tr, V3(0, 0, 1), len);
  /* железная дорога: проходит ровно под финальным прыжком */
  const z = RAIL.z, h = RAIL.y; for (let a = RAIL.x0; a < RAIL.x1; a += 43) { const b = a + 43; FB.box('trim', a, b, h - 1.5, h, z - RAIL.w, z + RAIL.w, { tint: D }); for (const k of [-1, 1]) { FB.box('steel', a, b, h + .16, h + .32, z + k * .76 - .05, z + k * .76 + .05, { only: NOBOT, tint: [.9, .8, .7] }); FB.box('trim', a, b, h, h + .6, z + k * (RAIL.w - .12) - .12, z + k * (RAIL.w - .12) + .12, { only: NOBOT }); } for (let q = a + .4; q < b; q += 1.4) FB.box('wood', q, q + .34, h, h + .16, z - 1.25, z + 1.25, { only: NOBOT, tint: [.4, .36, .34] }); if (Math.abs(a + 21 - 10) > 16) FB.cyl('trim', a + 21, -1, h - 1.5, z, 1.15, 1.15, { seg: 12, tint: D }); }
  const L = RAIL.x1 - RAIL.x0, W = 9, S = 17.4, col = [.93, .94, .95]; const T = Array.from({ length: W }, (_, i) => ({ p: V3((RAIL.x0 + RAIL.x1) / 2, h + .34, z), ry: 0, o: 60 + i * S, v: 25 }));
  movers(B => { B.box('flat', -8.4, 8.4, .5, 3.3, -1.42, 1.42, { tint: col }); B.box('flat', -8.42, 8.42, 1.7, 2.6, -1.46, 1.46, { only: ['pz', 'nz'], tint: [.05, .07, .10] }); for (let i = 0; i < 7; i++) B.box('flat', -7.6 + i * 2.3, -6.2 + i * 2.3, 1.82, 2.48, -1.5, 1.5, { only: ['pz', 'nz'], tint: [2.3, 1.95, 1.4] }); B.box('flat', -8.42, 8.42, .82, 1.16, -1.46, 1.46, { only: ['pz', 'nz'], tint: [1, .30, .08] }); B.box('flat', -7.9, 7.9, 3.3, 3.55, -1.1, 1.1, { tint: [.62, .64, .67] }); B.box('flat', -7.4, 7.4, .02, .5, -1.1, 1.1, { tint: [.08, .08, .09] }); }, T, V3(1, 0, 0), L);
}
/* Витая или круглая башня: этажи — полоса со стеклом по периметру, между ними каменные пояса */
function landmark(t) {
  const N = 44, H = t.h, y0 = 5, fl = 3.5 * 4, ring = (y, off) => { const u = sat((y - y0) / (H - y0)), s = t.w * lerp(1, t.top, Math.pow(u, 1.5)) + off, a = t.tw * u, o = []; for (let i = 0; i <= N; i++) { const q = i / N * TAU, c = Math.cos(q), n = Math.sin(q), r = s / Math.pow(Math.pow(Math.abs(c), t.sq) + Math.pow(Math.abs(n), t.sq), 1 / t.sq); o.push(V3(t.x + Math.cos(q + a) * r, y, t.z + Math.sin(q + a) * r)); } return o; };
  const band = (mat, ya, yb, off, col, step) => { const b = FB.buf(mat, t.x, t.z), T = META[mat], M0 = Math.max(1, Math.round((yb - ya) / step)); let prev = -1; for (let j = 0; j <= M0; j++) { const y = lerp(ya, yb, j / M0), p = ring(y, off), up = ring(y + .5, off), s = b.p.length / 3; let l = 0; for (let i = 0; i <= N; i++) { const A = p[(i + N - 1) % N], C = p[(i + 1) % N], tx = C.x - A.x, tz = C.z - A.z, ux = up[i].x - p[i].x, uz = up[i].z - p[i].z; _v.set(tz * .5, -(tz * ux - tx * uz), -tx * .5).normalize(); b.p.push(p[i].x, y, p[i].z); b.n.push(_v.x, _v.y, _v.z); b.c.push(col[0], col[1], col[2]); if (i) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); typeof T === 'object' ? b.u.push(Math.round(TAU * t.w / T.cw / T.c) * i / N, (y - H) / (T.fh * T.f)) : b.u.push(l / T, y / T); } if (prev >= 0) for (let i = 0; i < N; i++) b.i.push(prev + i, s + i, s + i + 1, prev + i, s + i + 1, prev + i + 1); prev = s; } };
  const cap = (y, off, up, mat, col) => { const p = ring(y, off), b = FB.buf(mat, t.x, t.z), s = b.p.length / 3; b.p.push(t.x, y, t.z); b.n.push(0, up, 0); b.u.push(0, 0); b.c.push(...col); for (const q of p) { b.p.push(q.x, y, q.z); b.n.push(0, up, 0); b.u.push((q.x - t.x) / 4, (q.z - t.z) / 4); b.c.push(...col); } for (let i = 1; i <= N; i++) up > 0 ? b.i.push(s, s + i + 1, s + i) : b.i.push(s, s + i, s + i + 1); };
  const st = [.86, .84, .82]; FB.box('trim', t.x - t.w - 6, t.x + t.w + 6, -1, 1.6, t.z - t.w - 6, t.z + t.w + 6, { only: NOBOT, tint: [.7, .68, .66] }); FB.box('panel', t.x - t.w - 2.4, t.x + t.w + 2.4, 1.6, y0 + 4, t.z - t.w - 2.4, t.z + t.w + 2.4, { only: SIDES }); FB.box('trim', t.x - t.w - 2.7, t.x + t.w + 2.7, y0 + 4, y0 + 4.7, t.z - t.w - 2.7, t.z + t.w + 2.7, { tint: st });
  band(t.st, y0, H, 0, WHITE, 3.5); for (let y = y0 + fl; y < H - 4; y += fl) { band('trim', y, y + .55, .22, st, .55); cap(y + .55, .22, 1, 'trim', st); cap(y, .22, -1, 'trim', st); }
  band('trim', H, H + 1.1, .3, st, 1.1); cap(H, .3, -1, 'trim', st); cap(H + 1.1, .3, 1, 'roofA', WHITE);
  const K = t.tw ? 4 : 10, seg = 18; for (let k = 0; k < K; k++) for (const dir of t.tw ? [0] : [1, -1]) for (let j = 0; j < seg; j++) { const P3 = v => { const y = lerp(y0 + 5, H + 1, v), p = ring(y, .34), f = ((k / K + (t.tw ? .125 : dir * v * .42)) % 1 + 1) % 1 * N, i = Math.floor(f); return p[i].clone().lerp(p[i + 1], f - i); }; FB.rod('steel', P3(j / seg), P3((j + 1) / seg), t.tw ? .30 : .20, t.tw ? [1, .86, .72] : [.92, .93, .95], 5); }
  if (t.tw) { FB.cyl('steel', t.x, H + 1.1, H + 9, t.z, 2.6, 1.2, { seg: 12 }); FB.rod('steel', V3(t.x, H + 9, t.z), V3(t.x, H + 32, t.z), .24, [.8, .8, .82], 6); FB.box('beacon', t.x - .4, t.x + .4, H + 32, H + 32.8, t.z - .4, t.z + .4); }
  else { for (let i = 0; i < 20; i++) { const p = ring(H, -.2), a = p[i * 2 + 1], b = p[(i * 2 + 5) % N]; FB.rod('steel', V3(a.x, H + 1, a.z), V3(b.x, H + 11, b.z), .16, [.92, .93, .95], 5); FB.rod('steel', V3(b.x, H + 1, b.z), V3(a.x, H + 11, a.z), .16, [.92, .93, .95], 5); } FB.box('beacon', t.x - .4, t.x + .4, H + 1.1, H + 14, t.z - .4, t.z + .4, { only: ['py'] }); FB.rod('steel', V3(t.x, H + 1, t.z), V3(t.x, H + 14, t.z), .2, [.8, .8, .82], 6); }
}
/* Недостроенная башня: ядро, плиты, колонны, арматура, оранжевая сетка */
function skeleton(B, x0, x1, z0, z1, h) {
  const F = 4.1, n = Math.max(4, Math.floor(h / F)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = [.86, .82, .76], w = x1 - x0, l = z1 - z0; B.box('trim', cx - 2.6, cx + 2.6, 0, n * F + 3.6, cz - 2.6, cz + 2.6, { only: NOBOT, tint: [.74, .7, .66] });
  for (let i = 1; i <= n; i++) { const y = i * F, part = i > n - 2, a = part ? x0 + w * .34 * (i - n + 2) : x0; B.box('trim', a, x1, y - .34, y, z0, z1, { tint: t }); if (i % 3 === 1 && !part) for (const [p, q, r, s] of [[x0 - .1, x1 + .1, z0 - .1, z0 - .04], [x0 - .1, x1 + .1, z1 + .04, z1 + .1]]) B.box('hot', p, q, y, y + 1.0, r, s, { tint: [.95, .9, .85] });
    for (const u of [0, .33, .67, 1]) for (const v of [0, .5, 1]) { const X = lerp(x0 + .5, x1 - .5, u), Z = lerp(z0 + .5, z1 - .5, v); if (X < a) continue; if (i < n) B.box('trim', X - .3, X + .3, y, y + F - .34, Z - .3, Z + .3, { only: SIDES, tint: t }); else for (const o of [-.16, .16]) B.rod('steel', V3(X + o, y, Z + o), V3(X + o, y + 1.5, Z + o), .025, [.5, .28, .18], 4); } }
  for (const u of [0, .33, .67, 1]) for (const v of [0, .5, 1]) { const X = lerp(x0 + .5, x1 - .5, u), Z = lerp(z0 + .5, z1 - .5, v); B.box('trim', X - .3, X + .3, 1, F - .34, Z - .3, Z + .3, { only: SIDES, tint: t }); }
}
/* Многоуровневый паркинг с машинами на крыше */
function parking(B, x0, x1, z0, z1, h, R) {
  const F = 3.1, n = Math.max(3, Math.round(h / F)), t = [.88, .86, .84], H = n * F; B.box('flat', x0 + 2.2, x1 - 2.2, 1, H - .4, z0 + 2.2, z1 - 2.2, { only: SIDES, tint: [.06, .06, .075] });
  for (let i = 1; i <= n; i++) { const y = i * F; B.box('trim', x0, x1, y - .36, y, z0, z1, { only: i === n ? [...SIDES, 'ny'] : ALLF, tint: t }); for (const [a, b, c, d] of [[x0, x1, z0, z0 + .24], [x0, x1, z1 - .24, z1], [x0, x0 + .24, z0 + .24, z1 - .24], [x1 - .24, x1, z0 + .24, z1 - .24]]) B.box(i % 2 ? 'trim' : 'panel', a, b, y, y + .92, c, d, { only: NOBOT, tint: t }); }
  B.box('roofB', x0, x1, H - .36, H, z0, z1, { only: ['py'] }); for (const [X, Z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) B.box('trim', X - .5, X + .5, 0, H + 1.0, Z - .5, Z + .5, { only: NOBOT, tint: t });
  const m = Math.floor((x1 - x0 - 2) / 2.7); for (let i = 0; i <= m; i++) { const X = x0 + 1.2 + i * 2.7; for (const [q, s] of [[z0 + 3.0, 1], [z1 - 3.0, -1]]) { B.box('flat', X - .06, X + .06, H + .05, H + .07, q - 2.4, q + 2.4, { only: ['py'], tint: [.9, .9, .86] }); if (i < m && R() < .72) carGeo(B, X + 1.35, H, q, s > 0 ? 0 : PI, CARC[R() * 7 | 0]); } }
  return H;
}
/* Крыша-сад: газон, настил, деревья в кадках */
function garden(T, w, l, h, R) {
  const r0 = -w / 2 + 2, r1 = w / 2 - 2, f0 = -l / 2 + 2, f1 = l / 2 - 2; vis(T, 'trim', r0, r1, h, h + .34, f0, f1, { only: SIDES, tint: [.72, .68, .62] }); vis(T, 'leaf', r0, r1, h, h + .34, f0, f1, { only: ['py'], tint: [.7, .8, .6] }); hit(T, r0, r1, h, h + .34, f0, f1); vis(T, 'wood', -1.1, 1.1, h + .34, h + .44, f0 + .4, f1 - .4, { only: NOBOT, tint: [.9, .8, .7] });
  const g = garden.g || (garden.g = new THREE.IcosahedronGeometry(1, 1)); for (let i = 0; i < 9; i++) { const s = R() < .5 ? -1 : 1, r = s * (1.9 + R() * (r1 - 2.6)), f = f0 + 1 + (f1 - f0 - 2) * (i + R() * .6) / 9.4, p = T.pt(r, f), k = .8 + R() * .7, tall = R() < .5; if (tall) SB.rod('wood', V3(p[0], h + .3, p[1]), V3(p[0], h + 1.9 * k, p[1]), .07, [.5, .4, .34], 5); for (let j = 0; j < (tall ? 3 : 1); j++) { const S = tall ? .95 * k : .55 * k; _m.makeScale(S, S * .86, S).setPosition(p[0] + (R() - .5) * S * 1.1, tall ? h + 2.2 * k + (R() - .3) * .7 : h + .34 + S * .5, p[1] + (R() - .5) * S * 1.1); const q = .72 + R() * .5; SB.geo('leaf', g, _m, [q, q, q * .8]); } }
}
/* Ближняя к трассе стена дома получает экран, неон, лестницу или граффити */
function dressFacade(T, w, l, h, d, st, R, n) {
  let best = 1e9, bx = 0, bz = 0; const c = T.pt(0, 0); for (let i = 0; i < n; i++) { const r = RECTS[i], x = clamp(c[0], r[0], r[1]), z = clamp(c[1], r[2], r[3]), q = Math.hypot(x - c[0], z - c[1]); if (q < best) { best = q; bx = x - c[0]; bz = z - c[1]; } }
  const px = Math.abs(bx) / w > Math.abs(bz) / l, side = px ? (bx > 0 ? 'r' : 'l') : (bz < 0 ? 'f' : 'b'), s = px ? (bx > 0 ? 1 : -1) : (bz < 0 ? 1 : -1), W = px ? w / 2 : l / 2, H2 = (px ? l : w) / 2, box = (a, b, o, p) => px ? [s > 0 ? W + o : -W - p, s > 0 ? W + p : -W - o, a, b] : [a, b, s > 0 ? W + o : -W - p, s > 0 ? W + p : -W - o], k = R();
  const wall = d < 40;
  if (h > 27 && k < .34 && dressFacade.scr < 8) { dressFacade.scr++; const m = Math.min(H2 - 1.2, 7.4), hh = m * .76, y1 = h - 2.4, e = box(-m, m, .12, .62); screenAd(T, side, e[0], e[1], y1 - hh, y1, e[2], e[3], n * .37 + dressFacade.scr * 1.7); if (wall) hit(T, e[0], e[1], y1 - hh, y1, e[2], e[3]); return; }
  if (h > 22 && k < .62 && dressFacade.neon < 14) { dressFacade.neon++; const a = (R() < .5 ? -1 : 1) * (H2 - 2.2), y1 = h - 1.6, y0 = y1 - 9.6, e = box(a - 1.2, a + 1.2, .10, .5), v = 'v' + (1 + (R() * 3 | 0)), fc = T.face(side), nc = [NEON.or, NEON.cy, NEON.pk, NEON.ye][R() * 4 | 0]; vis(T, 'sign', e[0], e[1], y0, y1, e[2], e[3], { only: [fc], rect: signRect(v) }); vis(T, 'steel', e[0], e[1], y0, y1, e[2], e[3], { only: ALLF.filter(q => q !== fc), tint: [.2, .21, .25] }); const q = (A, y) => { const g = box(A, A, .56, .56); return T.v(g[0], y, g[2]); }; for (const [A, Y, B, Z] of [[a - 1.3, y0 - .1, a - 1.3, y1 + .1], [a + 1.3, y0 - .1, a + 1.3, y1 + .1], [a - 1.3, y1 + .1, a + 1.3, y1 + .1], [a - 1.3, y0 - .1, a + 1.3, y0 - .1]]) SB.rod('neon', q(A, Y), q(B, Z), .05, nc, 6); if (wall) hit(T, e[0], e[1], y0, y1, e[2], e[3]); return; }
  if (d < 46 && (st === 'brick' || st === 'resid' || st === 'panel')) { if (px && k < .84) fireEscape(T, side, s * W, -2.4 + R() * 3, 1.4 + R() * 2, Math.max(4, h - 17), h - 2.4); for (let i = 0; i < 5; i++) if (px) wallAC(T, side, s * W, lerp(-H2 + 1, H2 - 2, R()), h - 4 - (R() * 4 | 0) * 3.4); if (R() < .5) wallDecal(T, side, lerp(-H2 + 3, H2 - 3, R()), s * W, h - 2.6, 4.6, 2.3, ['gr1', 'gr2', 'gr3'][R() * 3 | 0]); }
}
dressFacade.scr = dressFacade.neon = 0;
/* Стеклянные переходы между соседними башнями */
function skybridges(near) {
  let n = 0; for (const a of BLOCKS) for (const b of BLOCKS) { if (n > 9 || a === b || b.x0 <= a.x1 || b.x0 - a.x1 > 24 || a.br || b.br || Math.min(a.h, b.h) < 31) continue; const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1); if (z1 - z0 < 8) continue; const zc = (z0 + z1) / 2, y = Math.min(a.h, b.h) * .62, x0 = a.x1, x1 = b.x0; if (near(x0, x1, zc - 2, zc + 2) < 12) continue; if (((a.id * 7 + b.id) % 5) > 2) continue; a.br = b.br = 1; n++;
    SB.box('glass', x0, x1, y, y + 3.2, zc - 1.8, zc + 1.8, { only: ['pz', 'nz'] }); SB.box('trim', x0, x1, y - .5, y, zc - 2, zc + 2, { only: ['pz', 'nz', 'ny', 'py'] }); SB.box('trim', x0, x1, y + 3.2, y + 3.7, zc - 2, zc + 2, { only: ['pz', 'nz', 'ny', 'py'] }); for (let x = x0 + 2; x < x1 - 1; x += 3) SB.box('steel', x - .1, x + .1, y, y + 3.2, zc - 1.92, zc + 1.92, { only: ['px', 'nx', 'pz', 'nz'], tint: [.6, .62, .66] }); }
}
/* Колесо обозрения на набережной залива */
const Wheel = {
  build() {
    const { x, y, z, r } = WHEEL, B = new Batch(1e6), g = this.g = new THREE.Group(), c = [.94, .95, .96];
    for (const s of [-1.5, 1.5]) { for (const [R, t] of [[r, .20], [r - 2.2, .12]]) for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, b = (i + 1) / 64 * TAU; B.rod('steel', V3(Math.cos(a) * R, Math.sin(a) * R, s), V3(Math.cos(b) * R, Math.sin(b) * R, s), t, c, 6); } for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, b = (i + 1) / 64 * TAU; B.rod('neon', V3(Math.cos(a) * (r - 1.1), Math.sin(a) * (r - 1.1), s * 1.12), V3(Math.cos(b) * (r - 1.1), Math.sin(b) * (r - 1.1), s * 1.12), .09, i % 8 < 4 ? NEON.or : NEON.cy, 5); }
      for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, q = V3(Math.cos(a) * r, Math.sin(a) * r, s); if (i % 2 === 0) B.rod('steel', V3(Math.cos(a) * .8, Math.sin(a) * .8, s * .7), q, .06, c, 5); const b = (i + .5) / 32 * TAU; B.rod('steel', V3(Math.cos(a) * (r - 2.2), Math.sin(a) * (r - 2.2), s), V3(Math.cos(b) * r, Math.sin(b) * r, s), .05, c, 4); } }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; B.rod('steel', V3(Math.cos(a) * r, Math.sin(a) * r, -1.6), V3(Math.cos(a) * r, Math.sin(a) * r, 1.6), .10, c, 6); } B.rod('steel', V3(0, 0, -3.4), V3(0, 0, 3.4), .9, [.9, .5, .3], 14);
    B.build(g, { dynamic: 1, cast: false }); g.position.set(x, y, z); scene.add(g);
    for (const s of [-1, 1]) for (const k of [-1, 1]) FB.rod('steel', V3(x + k * 11, 1.2, z + s * 6), V3(x, y, z + s * 3.1), .55, [.92, .93, .95], 10); FB.box('trim', x - 20, x + 20, -1, 1.35, z - 10, z + 14, { only: NOBOT, tint: [.8, .78, .75] }); FB.box('panel', x - 6, x + 6, 1.35, 5.2, z + 8, z + 12.4, { only: SIDES }); FB.box('hot', x - 6.5, x + 6.5, 5.2, 5.6, z + 7.4, z + 13, {}); for (let i = 0; i < 12; i++) FB.box('lamp', x - 19 + i * 3.45, x - 18.8 + i * 3.45, 1.35, 3.4, z + 13.2, z + 13.4);
    const C = new Batch(1e6), hh = new THREE.Group(); C.box('flat', -1.1, 1.1, -2.5, -1.6, -1.05, 1.05, {}); C.box('flat', -1.02, 1.02, -1.6, -.72, -.97, .97, { only: SIDES, tint: [.05, .07, .10] }); C.box('flat', -1.15, 1.15, -.72, -.52, -1.1, 1.1, { tint: [.94, .95, .96] }); C.box('flat', -.07, .07, -.52, .1, -1.0, 1.0, { tint: [.7, .7, .72] }); C.build(hh, { dynamic: 1 });
    const m = this.c = new THREE.InstancedMesh(hh.children[0].geometry, M.flat, 16), k = new THREE.Color(); m.frustumCulled = false; for (let i = 0; i < 16; i++) m.setColorAt(i, k.setRGB(...[[1, .32, .10], [.08, .62, .66], [.94, .94, .92], [.96, .66, .12]][i % 4])); scene.add(m); this.tick(0);
  },
  tick(t) { const d = Math.hypot(camera.position.x - WHEEL.x, camera.position.z - WHEEL.z); if (d > 420 && t) return; const a = t * .085; this.g.rotation.z = a; for (let i = 0; i < 16; i++) { const q = a + i / 16 * TAU; _m.makeRotationZ(Math.sin(t * .9 + i) * .04).setPosition(WHEEL.x + Math.cos(q) * WHEEL.r, WHEEL.y + Math.sin(q) * WHEEL.r, WHEEL.z); this.c.setMatrixAt(i, _m); } this.c.instanceMatrix.needsUpdate = true; }
};
