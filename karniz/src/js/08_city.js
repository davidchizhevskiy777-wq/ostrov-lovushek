/* ===== Город вокруг: набережные, башни, далёкий горизонт, вантовый мост ===== */
function buildCity() {
  const R = mulberry(4242), Q = mulberry(777), rr = (a, b) => a + (b - a) * R(), near = (x0, x1, z0, z1, m) => { let d = 1e9; for (const r of RECTS) { const dx = Math.max(r[0] - x1, x0 - r[1], 0), dz = Math.max(r[2] - z1, z0 - r[3], 0); d = Math.min(d, Math.hypot(dx, dz)); } return d; };
  const base = RECTS.length; let id = 0;
  for (let i = 0; i < base; i++) { const r = RECTS[i], y = 1.1 + (id++ % 13) * .055, m = 1.15 + (id % 13) * .06; FB.box('trim', r[0] - m, r[1] + m, -1, y, r[2] - m, r[3] + m, { only: NOBOT, tint: [.7, .68, .66] }); }
  const P = 35, styles = ['brick', 'panel', 'glass', 'tower', 'resid', 'brick', 'glass']; let sk = 0, pk = 0, gd = 0;
  for (let gx = -12; gx <= 13; gx++) for (let gz = -22; gz <= 6; gz++) {
    const cx = gx * P + rr(-3, 3), cz = gz * P + rr(-3, 3); id++;
    const w = rr(17, 26), l = rr(17, 26), x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - l / 2, z1 = cz + l / 2;
    if (cx > 34 && cx < 104 && cz > -198) continue;                    // канал с солнечной дорожкой
    if (cz > -300 && cz < -216 && (cx > 24 || cz < -232)) continue;     // большой залив
    if (cx > 196 && cz < -95) continue; if (cz < -508 && cx > -130) continue; if (cz < -640) continue;
    const d = near(x0, x1, z0, z1); if (d < 8.5 || reserved(x0, x1, z0, z1)) continue;
    if (R() < .07 && d > 60) continue;
    const city = .5 + .5 * Math.sin(cx * .013 + 1.7) * Math.cos(cz * .011 - .6); let h;
    const sunSide = cx > 0 && cz < 0;
    if (d < 26) h = rr(15, 30); else if (d < 70) h = R() < (sunSide ? .1 : .3) ? rr(52, 88) : rr(16, 36); else h = rr(18, 44) + Math.pow(R(), 2.2) * 105 * (.35 + city);
    if (sunSide && cz > -230) h = Math.min(h, 40);
    const st = h > 58 ? styles[2 + (R() * 2 | 0)] : styles[R() * 7 | 0], g = rr(.72, 1.06), tint = [g * rr(.94, 1.06), g * rr(.94, 1.03), g * rr(.92, 1.06)], solidB = d < 40;
    const Bt = d < 90 ? SB : FB;
    if (d > 24 && d < 150 && sk < 5 && id % 13 === 4 && !(sunSide && cz > -230)) { sk++; const H = 46 + Q() * 26; FB.box('trim', x0 - 2.4, x1 + 2.4, -1, 1.1 + (id % 13) * .055, z0 - 2.4, z1 + 2.4, { only: NOBOT, tint: [.7, .68, .66] }); skeleton(Bt, x0, x1, z0, z1, H); if (solidB) addCol(x0, x1, -1, H + 3, z0, z1); if (sk < 4) crane(frame(x1 + 3.2, cz, 0), 0, 0, H + 22, sk % 2 ? 1 : -1, FB); continue; }
    if (d > 10 && d < 60 && pk < 5 && id % 7 === 2) { pk++; FB.box('trim', x0 - 2.4, x1 + 2.4, -1, 1.1 + (id % 13) * .055, z0 - 2.4, z1 + 2.4, { only: NOBOT, tint: [.7, .68, .66] }); const H = parking(SB, x0, x1, z0, z1, 19 + Q() * 10, Q); if (solidB) addCol(x0 - .5, x1 + .5, -1, H + .9, z0 - .5, z1 + .5); continue; }
    FB.box('trim', x0 - 2.4, x1 + 2.4, -1, 1.1 + (id % 13) * .055, z0 - 2.4, z1 + 2.4, { only: NOBOT, tint: [.7, .68, .66] });
    Bt.box(st, x0, x1, 0, h - .5, z0, z1, { only: SIDES, tint, top: h - .5, seed: id }); Bt.box('trim', x0 - .15, x1 + .15, h - .5, h, z0 - .15, z1 + .15, { only: [...SIDES, 'ny'], tint }); Bt.box(R() < .5 ? 'roofA' : 'roofB', x0 - .15, x1 + .15, h - .5, h, z0 - .15, z1 + .15, { only: ['py'] });
    if (solidB) { addCol(x0, x1, -1, h - .5, z0, z1); addCol(x0 - .15, x1 + .15, h - .5, h, z0 - .15, z1 + .15); }
    BLOCKS.push({ x0, x1, z0, z1, h, id }); if (d < 78 && st !== 'glass' || d < 60) dressFacade(frame(cx, cz, 0), w, l, h, d, st, Q, base);
    if (h > 62) { // ступенчатая корона небоскрёба
      const k = rr(.5, .72), H = rr(5, 16), a = [cx - w * k / 2, cx + w * k / 2, cz - l * k / 2, cz + l * k / 2]; Bt.box(st, a[0], a[1], h, h + H, a[2], a[3], { only: SIDES, tint, seed: id + 2 }); Bt.box('trim', a[0] - .2, a[1] + .2, h + H, h + H + .5, a[2] - .2, a[3] + .2, { tint });
      if (R() < .6) { Bt.rod('steel', V3(cx, h + H + .5, cz), V3(cx, h + H + rr(9, 20), cz), .16, [.6, .6, .62], 5); }
    } else if (d < 170) {
      const T = frame(cx, cz, 0); RF = [x0, x1, z0, z1];
      if (d < 90) {
        const pw = .3; for (const [a, b, c, e] of [[x0, x1, z0, z0 + pw], [x0, x1, z1 - pw, z1], [x0, x0 + pw, z0 + pw, z1 - pw], [x1 - pw, x1, z0 + pw, z1 - pw]]) { SB.box('trim', a, b, h, h + .8, c, e, { only: NOBOT, tint: [.9, .88, .86] }); if (solidB) addCol(a, b, h, h + .8, c, e); }
        const n = 2 + (R() * 4 | 0), keep = COL.length, kind = Q();
        if (kind < .2 && gd < 9) { gd++; garden(T, w, l, h, Q); } else if (kind < .36) { const nr = Math.floor((w - 5) / 1.04), nf = Math.floor((l - 4) / 2.5); solar(T, -w / 2 + 2.5, -l / 2 + 2, h, nr, nf); }
        else for (let i = 0; i < n; i++) { const r = rr(-w / 2 + 2.6, w / 2 - 4.6), f = -l / 2 + 2 + (i + .1) * (l - 5) / n, k = R(); if (k < .4) ac(T, r, r + rr(1.6, 2.6), f, f + 1.7, h, rr(1, 1.7)); else if (k < .6) duct(T, r, r + rr(2, 4), f, f + .9, h, .8); else if (k < .75) skylight(T, r, r + 2.4, f, f + 2, h, .8); else if (k < .9) stairhouse(T, r, r + 2.6, f, f + 2.4, h, 2.8, 'f', { tint }); else if (l / n > 4) waterTower(T, r + 1.4, f + 1.6, h, .9); }
        if (kind > .5 && kind < .72) dish(T, w / 2 - 2.2, -l / 2 + 2, h, 1.5, Q() < .5 ? 1 : -1); if (!solidB) COL.length = keep;
        if (R() < .3) { const keep2 = COL.length; mast(T, w / 2 - 1.4, l / 2 - 1.4, h, rr(5, 9)); if (!solidB) COL.length = keep2; }
      } else FB.box('trim', cx - 3, cx + 2, h, h + 3, cz - 2, cz + 3, { only: NOBOT, tint });
    }
  }
  RF = null; for (const t of TOWERS) landmark(t); buildRoads(); skybridges(near); Wheel.build();
  /* дальний силуэт за заливом */
  for (let i = 0; i < 74; i++) { const a = rr(-.9, 1.9), r = rr(430, 540), x = 80 + Math.sin(a) * r, z = -300 - Math.cos(a) * r, w = rr(16, 34), h = rr(20, 60) + Math.pow(R(), 3) * 110; if (x < 230 && z > -640) continue; FB.box(styles[R() * 7 | 0], x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, { only: SIDES, tint: [.8, .8, .84] }); FB.box('trim', x - w / 2 - .1, x + w / 2 + .1, h, h + 1, z - w / 2 - .1, z + w / 2 + .1, { only: NOBOT }); }
  /* мост через залив */
  { const z = -664, y = 26, c = [.86, .42, .3], X = [30, 190], T = 96; FB.box('trim', -140, 380, y - 1.6, y, z - 6, z + 6, { tint: [.6, .58, .56] });
    for (const x of X) for (const s of [-5.5, 5.5]) { FB.box('steel', x - 1.7, x + 1.7, -1, T, z + s - 1.1, z + s + 1.1, { tint: c }); }
    for (const x of X) for (const h of [T - 8, T - 34]) FB.box('steel', x - 1.2, x + 1.2, h, h + 3, z - 4.3, z + 4.3, { tint: c });
    for (const s of [-5.5, 5.5]) { const cab = x => { if (x < X[0]) return lerp(y, T, sat((x + 100) / 130)); if (x > X[1]) return lerp(T, y, sat((x - X[1]) / 130)); const u = (x - 110) / 80; return y + 8 + (T - y - 8) * u * u; }; for (let x = -100; x < 320; x += 10) { FB.rod('steel', V3(x, cab(x), z + s), V3(x + 10, cab(x + 10), z + s), .42, c, 5); if (cab(x) > y + 2) FB.rod('steel', V3(x, y, z + s), V3(x, cab(x), z + s), .13, c, 4); } } }
  /* катера и баржи */
  for (const [x, z, dx, dz, sp, L] of [[62, -40, 0, -1, 5, 15], [84, -150, 0, 1, 3.4, 22], [40, -262, 1, 0, 5.4, 18], [150, -250, -1, 0, 3, 26], [250, -330, 0, -1, 4, 20], [30, -560, 1, 0, 6, 16]]) {
    const B = new Batch(1e6), g = new THREE.Group(), w = L * .13; B.box('flat', -w, w, 0, 1.5, -L / 2, L / 2, { tint: [.86, .84, .8] }); B.box('hot', -w - .06, w + .06, .95, 1.15, -L / 2 - .06, L / 2 + .06, {}); B.box('flat', -w * .7, w * .7, 1.5, 3.4, -L * .05, L * .3, { tint: [.95, .94, .9] }); B.box('glass', -w * .72, w * .72, 2.3, 3.0, -L * .06, L * .31, { only: SIDES }); B.box('wood', -w * .8, w * .8, 1.5, 1.6, -L * .45, -L * .1, {});
    B.build(g, { dynamic: 1, cast: false }); g.rotation.y = Math.atan2(-dx, -dz); scene.add(g); BOATS.push({ g, x, z, dx, dz, sp, o: 0, span: 190 });
  }
}
