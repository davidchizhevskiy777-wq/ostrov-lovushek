
/* ---------- 13. Движение тела: процедурные позы, инерция, постановка рук и ног ----------
   S — откуда берём состояние: игрок (P), призрак или актёр в меню и примерочной.
   Сначала считается поза, потом двухзвенная IK ставит стопы на опору, а ладони — на край, стену
   или препятствие. Опорная стопа движется назад ровно со скоростью бега, поэтому не скользит. */
const POSE = ['px', 'pz', 'hx', 'hy', 'mx', 'sq', 'sx', 'sy', 'sz', 'cx', 'cy', 'cz', 'nx', 'ny', 'nz', 'shl', 'shr', 'lsx', 'lsy', 'lsz', 'lex', 'rsx', 'rsy', 'rsz', 'rex', 'ltx', 'ltz', 'lkx', 'laf', 'rtx', 'rtz', 'rkx', 'raf', 'low', 'plant', 'off', 'tum', 'lto', 'rto'];
const Pz = {};
function setPose(o) { for (const k of POSE) Pz[k] = o[k] ?? 0; }
const sideOf = S => { const [nx, nz] = S.wn, [tx, tz] = S.wt; return -(nx * -tz + nz * tx); }; // > 0 — стена справа по ходу
const side = () => sideOf(P);
const FOOT_C = PI + .34, STANCE = v => lerp(1.25, .54, sat((v - 2) / 13)), STRIDE = v => lerp(1.62, 5.7, sat(v / 16.5)); // центр опоры, её полуширина по фазе, длина цикла в метрах
function legRun(p, a, out, s) { const sw = Math.sin(p); out[s + 'tx'] = .16 + a * (.94 * sw + .1); out[s + 'kx'] = .2 + a * (1.62 * Math.pow(Math.max(0, Math.cos(p - .55)), 1.25) + .12 * Math.max(0, -sw)); out[s + 'af'] = a * (sw > 0 ? .22 * sw : .85 * sw); }
const pulse = (t, a, b, e = .35) => sstep(a, a + e, t) * (1 - sstep(b - e, b, t));

/* Стойка на месте: у каждого персонажа свои привычки. Кисти ведёт IK к точкам на теле */
function idlePose(o, R, S) {
  const t = R.idle, b = Math.sin(t * 1.75), H = R.hand, kind = S.idle || CHARS[R.char].idle, C = t % 16; let k = 9;
  const shift = Math.sin(t * .42) * .8 + Math.sin(t * .27 + 1) * .4;
  Object.assign(o, { px: -.04, mx: shift * .018, pz: shift * .022, hy: .12 + shift * .03, sx: -.05 - b * .012, cx: -.05 + b * .022, sz: -shift * .02, cz: -shift * .012, nx: .08, ny: Math.sin(t * .5) * .28 - .08, shl: b * .004, shr: b * .004, lsx: .14, lsz: -.17, lex: .42 + b * .03, rsx: .08, rsz: .17, rex: .48 - b * .03, ltx: .10, lkx: .16, ltz: -.09, rtx: -.05, rkx: .12, rtz: .10, sq: .012 + b * .003 });
  if (kind === 'iskra') { // поправляет перчатки, осматривается, разминает плечи
    const g = pulse(C, 2.2, 5.0, .5), g2 = pulse(C, 5.0, 7.2, .5), r = pulse(C, 9.5, 12.5, .5), q = Math.sin(t * 7) * .012;
    if (g > 0) { o.lsx = lerp(o.lsx, .62, g); o.lex = lerp(o.lex, 1.62, g); o.lsz = lerp(o.lsz, -.10, g); H.r = { j: 'lha', v: [.045, .02 + q, -.035], w: g, s: 1 }; o.nx = lerp(o.nx, .42, g); o.ny = lerp(o.ny, .22, g); }
    if (g2 > 0) { o.rsx = lerp(o.rsx, .62, g2); o.rex = lerp(o.rex, 1.62, g2); o.rsz = lerp(o.rsz, .10, g2); H.l = { j: 'rha', v: [-.045, .02 + q, -.035], w: g2, s: 1 }; o.nx = lerp(o.nx, .42, g2); o.ny = lerp(o.ny, -.22, g2); }
    if (r > 0) { const a = t * 3.4; o.shl += r * (.020 + .022 * Math.sin(a)); o.shr += r * (.020 + .022 * Math.sin(a)); o.cx += r * .06 * Math.cos(a); o.lsz -= r * .12; o.rsz += r * .12; o.lex += r * .3; o.rex += r * .3; o.nz = r * .16 * Math.sin(t * 1.9); }
  } else if (kind === 'strizh') { // постоянно разогревается
    const f = 5.6, h = Math.abs(Math.sin(t * f / 2)), j = pulse(C, 0, 6.2, .6) + pulse(C, 11.5, 16, .6), tw = pulse(C, 6, 9, .5), sh = pulse(C, 8.8, 11.6, .5); k = 16; const s = Math.sin(t * f / 2);
    o.off = j * h * .034; o.sq = .035 + j * (1 - h) * .045; o.mx = j * s * .035; o.lto = o.rto = j * h * .5; o.ltx = .20; o.lkx = .36; o.rtx = .06; o.rkx = .32; o.lsx = .35 + j * s * .22; o.rsx = .35 - j * s * .22; o.lex = o.rex = 1.25; o.lsz = -.24; o.rsz = .24; o.ny = Math.sin(t * .9) * .35; o.nx = .12;
    if (tw > 0) { const a = Math.sin(t * 3.0); o.cy = tw * a * .55; o.sy = tw * a * .3; o.lsx = lerp(o.lsx, .9, tw); o.rsx = lerp(o.rsx, .9, tw); o.lsz = lerp(o.lsz, -.75, tw); o.rsz = lerp(o.rsz, .75, tw); o.lex = o.rex = lerp(1.25, 1.75, tw); o.ny = -tw * a * .4; }
    if (sh > 0) { const a = t * 6; o.lsx = lerp(o.lsx, .1 + Math.sin(a) * .7, sh); o.rsx = lerp(o.rsx, .1 - Math.sin(a) * .7, sh); o.lex = o.rex = lerp(1.25, .25, sh); o.lsz = lerp(o.lsz, -.32, sh); o.rsz = lerp(o.rsz, .32, sh); o.nz = sh * Math.sin(t * 2.4) * .28; }
  } else if (kind === 'volna') { // спокойно читает маршрут
    const g = pulse(C, 3, 8.6, .7), a = Math.sin((C - 3) * .95) * .5; o.ny = lerp(Math.sin(t * .33) * .45, a, g); o.nx = lerp(.02, -.02, g); o.cy = o.ny * .22; o.sy = o.ny * .12; o.hy = .10; o.lsx = -.10; o.lsz = -.20; o.lex = .55; k = 7;
    if (g > 0) { o.rsx = lerp(o.rsx, 1.6, g); o.rex = lerp(o.rex, 1.9, g); H.r = { j: 'head', v: [.072, .165, -.135], w: g, s: 1, roll: 1 }; } else { o.rsx = .02; o.rex = .5; }
    const w = pulse(C, 10.4, 13.6, .6); if (w > 0) { o.lsx = lerp(o.lsx, 1.25, w); o.lsz = lerp(o.lsz, -.10, w); o.lex = lerp(o.lex, .22, w); o.ny = lerp(o.ny, .16, w); }
  } else if (kind === 'kontur') { // проверяет лямки и готовится к разбегу
    const g = pulse(C, 1.4, 4.8, .5), v = pulse(C, 5.0, 7.6, .5), c = pulse(C, 9.0, 13.8, .7), q = Math.sin(t * 6) * .012; o.lsz = -.24; o.rsz = .24; o.ltz = -.13; o.rtz = .14;
    if (g > 0) { H.l = { j: 'chest', v: [-.115, .10 + q, -.165], w: g, s: 1 }; H.r = { j: 'chest', v: [.115, .10 + q, -.165], w: g, s: 1 }; o.lex = o.rex = lerp(o.lex, 1.9, g); o.nx = lerp(o.nx, .38, g); }
    if (v > 0) { o.lsx = lerp(o.lsx, .70, v); o.lex = lerp(o.lex, 1.75, v); H.r = { j: 'lha', v: [.05, .06 + q, -.02], w: v, s: 1 }; o.nx = lerp(o.nx, .45, v); o.ny = lerp(o.ny, .25, v); }
    if (c > 0) { o.sq = lerp(o.sq, .20, c); o.px = lerp(o.px, -.62, c); o.sx -= c * .16; o.nx = lerp(o.nx, .62, c); o.ny = lerp(o.ny, 0, c); o.stag = c; o.lsx = lerp(o.lsx, .95, c); o.rsx = lerp(o.rsx, -.55, c); o.lex = lerp(o.lex, 1.1, c); o.rex = lerp(o.rex, 1.15, c); }
  }
  return k;
}
function computePose(R, S, dt) {
  const st = S.st, sp = Math.hypot(S.vx, S.vz), ph = R.ph, o = { plant: 1 }, r = clamp(sp / 14, 0, 1.45), sn = Math.sin(ph); let k = 16; R.hand = { l: null, r: null }; R.stag = 0;
  if (st === 'ground') {
    if (sp < .7) { k = idlePose(o, R, S); R.stag = o.stag || 0; if (S.perfT < .5) o.sq = (o.sq || 0) + .05; }
    else {
      const a = lerp(.34, 1, sat(r)), brk = clamp(-R.acc * .012, 0, .5); legRun(ph, a, o, 'l'); legRun(ph + PI, a, o, 'r'); k = 34;
      Object.assign(o, {
        px: -(.07 + .30 * r) - clamp(R.acc * .006, -.26, .24), hy: -.13 * sn * a, pz: -R.turn * .055, mx: -.014 * Math.cos(ph - .3) * a, sx: -.05 - .1 * r + brk * .3, sy: .1 * sn * a, sz: R.turn * .012, cx: -.04 + brk * .2, cy: .26 * sn * a, cz: R.turn * .010, nx: .1 + .27 * r - brk * .2, ny: -.22 * sn * a * .5 + R.turn * .035,
        shl: -.008 * sn * a, shr: .008 * sn * a, lsx: -.12 - 1.02 * a * sn, lsz: -.17 - .05 * r - brk * .5, lsy: .12, lex: 1.32 + .1 * r - .5 * a * sn, rsx: -.12 + 1.02 * a * sn, rsz: .17 + .05 * r + brk * .5, rsy: -.12, rex: 1.32 + .1 * r + .5 * a * sn, off: .050 * a * (1 + Math.cos(2 * ph - 3.8)) * sat(r), sq: .012 + .018 * a
      });
    }
  } else if (st === 'press') { // амортизация на пружине
    const m = Math.sin(sat(S.t / .1) * PI); k = 30; Object.assign(o, { px: -.22, sx: -.18, nx: .3, sq: .06 + .22 * m, lsx: .2 - .6 * m, lsz: -.5, lex: .5, rsx: .2 - .6 * m, rsz: .5, rex: .5, ltx: .3, lkx: .5, rtx: .25, rkx: .5, ltz: -.1, rtz: .1 });
  } else if (st === 'air') {
    o.plant = 0; const f = S.vy, d = R.side; k = 15;
    if (S.slam) { k = 26; Object.assign(o, { px: -.34, sx: -.32, cx: -.2, nx: .4, lsx: -1.2, lsz: -.7, lex: .5, rsx: -1.2, rsz: .7, rex: .5, ltx: .75, lkx: 1.5, laf: -.35, rtx: .55, rkx: 1.35, raf: -.35, ltz: -.08, rtz: .08 }); }
    else if (S.dashT > 0) { k = 30; Object.assign(o, { px: -1.05, sx: -.1, nx: .75, lsx: -.9, lsz: -.35, lex: .1, rsx: -.9, rsz: .35, rex: .1, ltx: -.1, lkx: .3, rtx: -.45, rkx: .5, laf: -.9, raf: -.9, lto: .4, rto: .4 }); }
    else if (S.kickT > 0 || (S.jumped && f > 1.5)) { // толчок: колено вверх, вторая нога вытянута
      Object.assign(o, { px: -.24, sx: -.06, cy: .2 * d, sy: .08 * d, nx: .22, off: 0, shl: .012, shr: .012 }); const u = d > 0; o[u ? 'ltx' : 'rtx'] = 1.28; o[u ? 'lkx' : 'rkx'] = 1.42; o[u ? 'rtx' : 'ltx'] = -.52; o[u ? 'rkx' : 'lkx'] = .42; o[u ? 'raf' : 'laf'] = -.95; o[u ? 'rto' : 'lto'] = .55; o[u ? 'rsx' : 'lsx'] = 1.65; o[u ? 'rex' : 'lex'] = .95; o[u ? 'lsx' : 'rsx'] = -.95; o[u ? 'lex' : 'rex'] = .8; o.lsz = -.3; o.rsz = .3;
    } else if (f > -15) { const w = Math.sin(R.idle * 6) * .08; Object.assign(o, { px: -.2, sx: -.22, cx: -.08, nx: .34, lsx: .55 + w, lsz: -.95 - w, lex: .7, rsx: .35 - w, rsz: .95 - w, rex: .7, ltx: 1.05, lkx: 1.45, laf: -.15, rtx: .6, rkx: 1.35, raf: -.35 }); } // группировка
    else { const w = Math.sin(R.idle * 15), v = Math.cos(R.idle * 15), pr = sstep(-20, -34, f); Object.assign(o, { px: .06 - pr * .12, sx: -.14, nx: .40, lsx: .5 + w * .35, lsz: -1.5 + v * .25, lex: .5, rsx: .5 - w * .35, rsz: 1.5 + v * .25, rex: .5, ltx: .75 + w * .22, lkx: .85, rtx: .15 - w * .22, rkx: .75, laf: .15, raf: -.1 }); }
  } else if (st === 'slide') {
    k = 24; const d = R.side > 0; Object.assign(o, { plant: 0, px: .92, pz: d ? .13 : -.13, sx: -.42, cx: -.32, nx: -.25, low: 1, cy: d ? -.3 : .3 });
    Object.assign(o, d ? { ltx: 1.5, lkx: .08, laf: .5, rtx: 1.72, rkx: 2.0, raf: -.25, rtz: .35, rsx: -.95, rsz: .62, rex: .25, lsx: .75, lsz: -.55, lex: .8 } : { rtx: 1.5, rkx: .08, raf: .5, ltx: 1.72, lkx: 2.0, laf: -.25, ltz: -.35, lsx: -.95, lsz: -.62, lex: .25, rsx: .75, rsz: .55, rex: .8 }); R.hand[d ? 'r' : 'l'] = { ground: 1, w: sat(S.t / .12) * .9 };
  } else if (st === 'roll') { // полный оборот: плечо, спина, выход на ногу
    k = 30; const t = sat(S.t / .4), out = sstep(.72, 1, t), en = 1 - sstep(0, .22, t); Object.assign(o, { plant: 0, px: lerp(-.5, -.62, en), sx: lerp(-.75, -.2, out), cx: lerp(-.55, -.12, out), nx: lerp(-.62, .3, out), low: 2, ltx: lerp(1.75, 1.35, out), lkx: lerp(2.25, 1.5, out), rtx: lerp(1.6, .5, out), rkx: lerp(2.2, 1.7, out), laf: -.5, raf: -.5, lsx: lerp(1.35, 2.1, en), lsz: -.1, lex: lerp(1.55, .5, en), rsx: lerp(1.25, 2.0, en), rsz: .1, rex: lerp(1.6, .6, en), tum: sstep(-.04, 1, t) * TAU, cy: .25 * Math.sin(t * PI) });
  } else if (st === 'wall') { // бег по стене: корпус наклонён от стены, ближняя рука касается её
    const right = sideOf(S) > 0, a = .95; legRun(ph, a, o, 'l'); legRun(ph + PI, a, o, 'r'); k = 30; Object.assign(o, { plant: 1, px: -.22, pz: right ? .46 : -.46, sx: -.1, sz: right ? -.12 : .12, cy: right ? -.16 : .16, nx: .24, nz: right ? -.2 : .2, off: .03, sq: .03, lsx: -.1 - .8 * sn, lsz: -.2, lex: 1.2, rsx: -.1 + .8 * sn, rsz: .2, rex: 1.2 });
    if (right) { o.rsx = .7; o.rsz = 1.1; o.rex = .3; o.lsz = -.75; } else { o.lsx = .7; o.lsz = -1.1; o.lex = .3; o.rsz = .75; } R.hand[right ? 'r' : 'l'] = { wall: right ? 1 : -1, w: sat(S.t / .1) };
  } else if (st === 'climb') {
    k = 28; const q = Math.sin(S.t * 26); Object.assign(o, { plant: 0, px: .08, sx: .06, nx: .55, lsx: 2.65 + q * .4, lsz: -.14, lex: .35 - q * .25, rsx: 2.65 - q * .4, rsz: .14, rex: .35 + q * .25, ltx: .95 + q * .6, lkx: 1.35 + q * .3, rtx: .95 - q * .6, rkx: 1.35 - q * .3, laf: -.4, raf: -.4, shl: .02 + q * .015, shr: .02 - q * .015 });
  } else if (st === 'vault') {
    const m0 = S.m, t = sat(S.t / m0.T), m = Math.sin(t * PI); k = 32; o.plant = 0; const reach = sstep(-.02, m0.a * .8, t) * (1 - sstep(Math.min(m0.b + .04, .96), 1.04, t));
    if (S.vaultK === 3) { // медленный перелаз: рука на край, нога через верх
      k = 20; const u = sstep(.15, .5, t), w = sstep(.5, .95, t); Object.assign(o, { px: -.45 * m, pz: -.25 * m, sx: -.2 * m, cy: -.25 * m, nx: .35, ltx: lerp(.2, 1.65, u) - w * 1.2, lkx: lerp(.3, 1.2, u) - w * .7, rtx: lerp(-.1, .1, u) + w * .9 * Math.sin(w * PI), rkx: .4 + 1.1 * m, ltz: -.15 * m, laf: -.2, raf: -.5, lsx: .5, lsz: -.7 * m, lex: .8, rsx: .5, rsz: .35, rex: .25 }); R.hand.r = { obst: 1, w: reach, x: .26 };
    } else if (S.vaultK === 2) { Object.assign(o, { px: -.95 * m - .2, sx: -.25, nx: .8, lsx: lerp(2.2, .15, t), lsz: -.16, lex: .12, rsx: lerp(2.2, .15, t), rsz: .16, rex: .12, ltx: lerp(-.3, 1.75, sstep(.2, .75, t)), lkx: 1.9 * m + .3, rtx: lerp(-.3, 1.65, sstep(.2, .75, t)), rkx: 1.9 * m + .3, laf: -.6, raf: -.6, ltz: -.1, rtz: .1, shl: .02, shr: .02 }); R.hand.l = { obst: 1, w: reach, x: -.17 }; R.hand.r = { obst: 1, w: reach, x: .17 }; } // «конг» двумя руками
    else { const d = S.vaultK ? 1 : -1; Object.assign(o, { px: -.3, pz: d * .62 * m, sx: -.2, cy: -d * .3 * m, nx: .3, ltx: lerp(.4, 1.35, m), lkx: .5 + m * .5, rtx: lerp(.2, 1.15, m), rkx: .35 + m * .95, ltz: d * .4 * m, rtz: d * .4 * m, laf: -.4, raf: -.4 }); if (d > 0) Object.assign(o, { lsx: .35, lsz: -.55 - .3 * m, lex: .1, rsx: 1.1, rsz: .85, rex: .7 }); else Object.assign(o, { rsx: .35, rsz: .55 + .3 * m, rex: .1, lsx: 1.1, lsz: -.85, lex: .7 }); R.hand[d > 0 ? 'l' : 'r'] = { obst: 1, w: reach, x: -d * .34 }; }
  } else if (st === 'mantle') {
    const t = sat(S.t / S.m.T), e = sstep(.35, .95, t), w = 1 - sstep(.74, 1, t); k = 36; o.plant = 0; R.hand.l = { edge: 1, w, x: -.19 }; R.hand.r = { edge: 1, w, x: .19 };
    Object.assign(o, { px: lerp(.1, -.75, e), sx: -.25 * e, nx: lerp(.6, .5, e), lsx: lerp(2.95, .35, e), lsz: -.16, lex: lerp(.5, .15, e), rsx: lerp(2.95, .35, e), rsz: .16, rex: lerp(.5, .15, e), ltx: lerp(.1, 1.75, e), lkx: lerp(.45, 1.85, e), rtx: lerp(-.1, .25, e), rkx: lerp(.7, 1.0, e), laf: -.4, raf: -.7, shl: .03 * (1 - e), shr: .03 * (1 - e), rto: .4 * e });
  }
  setPose(o); return k;
}
/* Двухзвенная IK: цель и направление сгиба в мировых координатах, w — вес поверх позы */
const _k = { A: V3(0, 0, 0), D: V3(0, 0, 0), N: V3(0, 0, 0), X: V3(0, 0, 0), Y: V3(0, 0, 0), Z: V3(0, 0, 0), S: V3(0, 0, 0), M: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Quaternion() };
function ik2(up, lo, la, lb, T, pole, w, sg) { // sg −1 — колено, +1 — локоть
  const { A, D, N, X, Y, Z, S, M: m4, q, p } = _k; up.getWorldPosition(A); D.subVectors(T, A); let d = D.length(); if (d < 1e-4) return; D.divideScalar(d); d = clamp(d, Math.abs(la - lb) + .02, la + lb - .002);
  N.crossVectors(D, pole); if (N.lengthSq() < 1e-6) return; N.normalize(); const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), a = Math.acos(ca), cb = clamp((la * la + lb * lb - d * d) / (2 * la * lb), -1, 1), bend = PI - Math.acos(cb);
  Z.crossVectors(N, D); Y.copy(D).multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)); // направление верхнего звена, сустав смотрит на pole
  S.copy(D).multiplyScalar(d).addScaledVector(Y, -la).normalize(); if (sg < 0) X.crossVectors(S, Y); else X.crossVectors(Y, S); if (X.lengthSq() < 1e-7) X.copy(N).multiplyScalar(sg < 0 ? 1 : 1); X.normalize(); Y.negate(); Z.crossVectors(X, Y); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4); up.parent.getWorldQuaternion(p).invert(); q.premultiply(p); up.quaternion.slerp(q, w); lo.rotation.x = lerp(lo.rotation.x, sg * bend, w); up.updateMatrixWorld(true);
}
const _T = V3(0, 0, 0), _pole = V3(0, 0, 0), _fq = new THREE.Quaternion(), _fe = new THREE.Euler(0, 0, 0, 'YXZ');
const LOWS = [['head', .10, .13], ['chest', .15, .13], ['pack', 0, .15], ['hips', 0, .12], ['lsh', 0, .07], ['rsh', 0, .07], ['lel', 0, .05], ['rel', 0, .05], ['lkn', 0, .062], ['rkn', 0, .062], ['lan', 0, .07], ['ran', 0, .07], ['lto', 0, .03], ['rto', 0, .03]];
function footFlat(R, s, yaw, pitch, roll, w) { const an = R.J[s + 'an']; _fq.setFromEuler(_fe.set(pitch, yaw, roll)); an.parent.getWorldQuaternion(_k.p).invert(); _fq.premultiply(_k.p); an.quaternion.slerp(_fq, w); an.updateMatrixWorld(true); }

function updateCharacter(R, S, dt, al = 1) {
  const J = R.J, c = R.cur, sp = Math.hypot(S.vx, S.vz); R.idle += dt; const h = Math.max(dt, .004);
  R.acc = lerp(R.acc, (sp - R.lsp) / h, damp(9, dt)); R.lsp = sp;
  let face = S.yaw; if (S.st === 'climb') face = Math.atan2(S.wn[0], S.wn[1]); else if (S.st === 'mantle') face = Math.atan2(-S.m.ax, -S.m.az); else if (S.face !== undefined) face = S.face; else if (sp > .6) face = Math.atan2(-S.vx, -S.vz);
  const d = angDiff(S.yaw, face), rt = damp(S.st === 'ground' ? 20 : 15, dt); S.yaw += d * rt; R.turn = lerp(R.turn, clamp(d / h * rt, -9, 9), damp(8, dt));
  /* фаза бега привязана к пройденному пути */
  const run = S.st === 'ground' || S.st === 'wall', v = S.st === 'wall' ? S.wa : sp, HW_ = STANCE(v), len = STRIDE(v);
  if (run && v > .7) { const pp = R.ph; R.ph += TAU * v / len * dt; for (const [q, s] of [[FOOT_C - HW_, -1], [FOOT_C - HW_ + PI, 1]]) if (Math.floor((pp - q) / TAU) !== Math.floor((R.ph - q) / TAU)) { if (R.onStep) R.onStep(s, v); R.side = s; } }
  const k = computePose(R, S, dt), t = S.st === 'roll' ? damp(46, dt) : damp(k, dt); for (const q of POSE) c[q] = q === 'tum' ? Pz.tum : lerp(c[q], Pz[q], t);
  const sq = Math.min(S.squash, 1.25), Y = lerp(S.oy, S.y, al), px = lerp(S.ox, S.x, al), pz = lerp(S.oz, S.z, al);
  J.root.position.set(px, Y, pz); J.root.rotation.y = S.yaw; J.lean.rotation.z = c.pz; J.lean.position.x = S.st === 'wall' ? sideOf(S) * .10 : 0;
  const pitch = c.px - sq * .42, lt = c.ltx + sq * .85, lk = c.lkx + sq * 1.55, rtg = c.rtx + sq * .7, rk = c.rkx + sq * 1.45, legLen = (th, kn, af) => L_TH * Math.cos(th) + L_SH * Math.cos(th - kn) + L_FT + .15 * Math.max(0, -Math.sin(af));
  const stand = Math.max(legLen(lt, lk, c.laf), legLen(rtg, rk, c.raf)) + .02, idle = S.st === 'ground' && sp < .7, full = HIP0 + .012; let hipY = lerp(S.st === 'climb' ? .98 : .93, idle || S.st === 'press' ? full - c.sq - sq * .30 : Math.min(stand, full) - c.sq * .6, c.plant) + c.off; if (c.low > .01) hipY = lerp(hipY, c.low > 1 ? .46 : .24, sat(c.low));
  J.tum.position.set(c.mx, hipY, 0); J.tum.rotation.x = S.st === 'roll' ? -c.tum : 0;
  J.hips.rotation.set(pitch, c.hy, 0); J.spine.rotation.set(c.sx - sq * .2, c.sy, c.sz); J.chest.rotation.set(c.cx, c.cy, c.cz + c.sz * .6);
  /* голова и плечи догоняют корпус с задержкой */
  const z = R.sp, ax = clamp((S.vy - R.pv.y) / h, -400, 400), ac = clamp(R.acc, -60, 60); R.pv.y = S.vy;
  const spring = (a, b, target, K, D) => { z[b] += ((target - z[a]) * K - z[b] * D) * Math.min(dt, .033); z[a] = clamp(z[a] + z[b] * Math.min(dt, .033), -.7, .7); };
  spring('hx', 'hv', clamp(-ax * .0011 - ac * .0014, -.3, .3), 150, 15); spring('px', 'vx', clamp(ax * .0012 - ac * .0020 + (run && v > .7 ? .055 * Math.sin(R.ph * 2 + .6) * sat(v / 12) : 0), -.32, .32), 170, 10); spring('pz', 'vz', clamp(R.turn * .030, -.25, .25) + (run && v > .7 ? .05 * Math.sin(R.ph) * sat(v / 12) : 0), 150, 9); spring('sx', 'sv', clamp(-S.vy * .018 + sp * .035, -1.1, 1.3), 90, 7);
  J.neck.rotation.set(c.nx * .5 + z.hx * .5, c.ny * .5, c.nz * .5); J.head.rotation.set(c.nx * .5 + sq * .3 + z.hx * .6, c.ny * .5, c.nz * .5); J.pack.rotation.set(z.px * .55, 0, z.pz * .6); J.pack.position.y = .22 + z.px * .035; J.hood.rotation.set(-z.px * .9, 0, z.pz * .7);
  for (const s of ['l', 'r']) J[s + 'st'].rotation.set(-J.chest.rotation.x - pitch - z.sx * 1.0 + Math.sin(R.idle * 9 + (s === 'l' ? 1 : 0)) * .05 * (1 + sp * .2), 0, z.pz + Math.sin(R.idle * 7 + (s === 'l' ? 2 : 0)) * .04 * (1 + sp * .15));
  J.lsh.position.y = .225 + c.shl; J.rsh.position.y = .225 + c.shr;
  J.lsh.rotation.set(c.lsx + sq * .3, c.lsy, c.lsz - sq * .35); J.rsh.rotation.set(c.rsx + sq * .3, c.rsy, c.rsz + sq * .35); J.lel.rotation.set(c.lex, 0, 0); J.rel.rotation.set(c.rex, 0, 0); J.lha.rotation.set(0, 0, 0); J.rha.rotation.set(0, 0, 0);
  J.lth.rotation.set(lt - pitch, 0, c.ltz); J.rth.rotation.set(rtg - pitch, 0, c.rtz); J.lkn.rotation.set(-lk, 0, 0); J.rkn.rotation.set(-rk, 0, 0); J.lan.rotation.set(c.laf - (lt - lk), 0, 0); J.ran.rotation.set(c.raf - (rtg - rk), 0, 0); J.lto.rotation.x = c.lto; J.rto.rotation.x = c.rto;
  J.root.updateMatrixWorld(true);
  /* --- опора --- */
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), W3 = (o, x, y, f) => o.set(px + x * cy - f * sy, Y + y, pz - x * sy - f * cy); // x вправо, f вперёд
  _pole.set(-sy, .12, -cy);
  if (idle || S.st === 'press') for (const [s, q] of [['l', -1], ['r', 1]]) { // стоим: обе стопы на месте, таз свободно «дышит»
    const w = idle ? damp(1, 9) * 1 : 1; let f = q < 0 ? .045 + R.stag * .20 : -.055 - R.stag * .26, x = q * .112; W3(_T, x, L_FT - .001 + (R.stag && q > 0 ? .02 * R.stag : 0), f);
    if (S.gcol && idle) { const b = S.gcol, m = .05; _T.x = clamp(_T.x, Math.min(b.x0 + m, _T.x > b.x0 ? _T.x : b.x0 + m), b.x1 - m); _T.x = Math.max(_T.x, b.x0 + m); _T.z = clamp(_T.z, b.z0 + m, b.z1 - m); }
    _T.y += c.off + (c.off > .004 ? .0 : 0); if (c.lto > .02) _T.y += .10 * Math.sin(c.lto) - c.off * .5; ik2(J[s + 'th'], J[s + 'kn'], L_TH, L_SH, _T, _pole, w, -1); footFlat(R, s, S.yaw - q * .16, -(c[s + 'to'] || 0) - (R.stag && q > 0 ? .35 * R.stag : 0), 0, w);
  } else if (run && v > .7) for (const [s, q] of [['l', 0], ['r', PI]]) {
    let p = (R.ph + q - FOOT_C) % TAU; if (p > PI) p -= TAU; if (p < -PI) p += TAU; const u = p / HW_, w = sstep(1.42, .92, Math.abs(u)); if (w <= 0) continue; // окно опоры
    const f = -p / TAU * len + .07 + v * .004, sgn = s === 'l' ? -1 : 1, roll = sstep(.35, 1.15, u), hit_ = sstep(-.55, -1.1, u), lift = Math.max(0, Math.abs(u) - 1) * .16; let yaw = S.yaw;
    if (S.st === 'wall') { const k = sideOf(S) > 0 ? 1 : -1; W3(_T, k * (.34 - .075 - lift) - J.lean.position.x * 0, .16 + (s === 'l' ? .03 : 0) + (k * sgn < 0 ? .10 : 0), f); ik2(J[s + 'th'], J[s + 'kn'], L_TH, L_SH, _T, _pole, w * .92, -1); footFlat(R, s, yaw, -roll * .5, k * .75, w * .9); }
    else { W3(_T, sgn * lerp(.085, .055, sat(v / 14)), L_FT - .002 + lift + .105 * Math.sin(roll * .75), f + roll * .02); ik2(J[s + 'th'], J[s + 'kn'], L_TH, L_SH, _T, _pole, w, -1); footFlat(R, s, yaw, -roll * .75 + hit_ * .16, 0, w); }
    J[s + 'to'].rotation.x = roll * .62 * w;
  }
  /* --- подкат: согнутая нога лежит под вытянутой; перекат: нижняя точка тела всегда на крыше --- */
  if (S.st === 'slide') { const w = sat(S.t / .10), s = R.side > 0 ? 'r' : 'l', q = R.side > 0 ? 1 : -1; W3(_T, -q * .03, .085, .30); _pole.set(q * cy * .9 - sy * .35, .28, -q * sy * .9 - cy * .35); ik2(J[s + 'th'], J[s + 'kn'], L_TH, L_SH, _T, _pole, w, -1); }
  if (c.low > .05) { let lo = 9; for (const [j, y, r] of LOWS) { _T.set(0, y, 0); J[j].localToWorld(_T); lo = Math.min(lo, _T.y - r); } const e = Y + .012 - lo; J.tum.position.y += (S.st === 'roll' ? e : Math.max(0, e)) * sat(c.low); J.root.updateMatrixWorld(true); }
  /* --- ладони --- */
  for (const [s, q] of [['l', -1], ['r', 1]]) { const g = R.hand[s]; if (!g || g.w <= .01) continue; let w = g.w, lim = .56; const sh = J[s + 'sh'], el = J[s + 'el'];
    if (g.j) { J[g.j].localToWorld(_T.set(...g.v)); _pole.set(q * cy * .9 + sy * .1, -1, -q * sy * .9 + cy * .1); }
    else if (g.ground) { W3(_T, q * .42, .05, -.18); _pole.set(sy, .2, cy); }
    else if (g.wall) { const u = ((R.ph / PI) % 1 + 1) % 1; W3(_T, q * .325, 1.42, .42 - u * .30); _pole.set(sy * .5, -1, cy * .5); }
    else if (g.obst) { const m = S.m, e = m.e + Math.min(.30, m.D * .3); _T.set(m.x0 + m.dx * e - m.dz * g.x, m.top + .045, m.z0 + m.dz * e + m.dx * g.x); _pole.set(q * cy * .7 + sy, .25, -q * sy * .7 + cy); }
    else if (g.edge) { const m = S.m, x = g.x; _T.set(m.x1 - m.ax * .25 - m.az * x, m.y1 + .035, m.z1 - m.az * .25 + m.ax * x); _pole.set(q * cy * .8, -.4 + 1.2 * sat(S.t / m.T), -q * sy * .8); }
    sh.getWorldPosition(_k.A); const dd = _k.A.distanceTo(_T); if (!g.j) w *= 1 - sstep(lim, lim + .22, dd); if (w > .01) { ik2(sh, el, L_UA, L_FA + .055, _T, _pole, w, 1); if (g.obst || g.edge || g.ground) { const ha = J[s + 'ha']; ha.rotation.x = lerp(0, 1.15, w); } }
  }
  J.root.updateMatrixWorld(true);
  for (const s of R.strips) if (R.shown) s.tick(R, S, dt);
}
