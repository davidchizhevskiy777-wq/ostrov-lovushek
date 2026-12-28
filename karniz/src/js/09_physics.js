

/* ---------- 09. Физика и паркур. Фиксированный шаг 120 Гц ---------- */
const DT = 1 / 120;
const T_ = {                       // настройка «тяжёлой резкости»
  gUp: 30, gDown: 55.5,            // падение в 1.85 раза тяжелее подъёма
  jump: 12.6, vMax: 42, slam: 34,
  run: 10.5, sprint: 14, flowSpd: 6.5,
  accLow: 95, accHigh: 36, brake: 125, air: 44,
  coyote: 0.11, buffer: 0.12,
  hardV: 27, midV: 19,
  kickOut: 10.4, kickUp: 12.7, wallMax: 0.95
};
const HW = 0.34, HSTAND = 1.78, HLOW = 0.8;

/* Сетка коллайдеров */
const CELL = 8, GRID = new Map(); let stampN = 0;
function buildGrid() { for (const c of COL) { const w = c.x1 - c.x0, l = c.z1 - c.z0, h = c.y1 - c.y0; c.nc = !!c.bar || Math.min(w, l) < .4 && Math.max(w, l) < 1.2 || h < 1.4 && Math.min(w, l) < 1.4; for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++) for (let j = Math.floor(c.z0 / CELL); j <= Math.floor(c.z1 / CELL); j++) { const k = i * 4096 + j; let a = GRID.get(k); if (!a) GRID.set(k, a = []); a.push(c); } } } // nc — мелочь, сквозь которую камере можно смотреть
function gather(x0, x1, z0, z1, out) { out.length = 0; const s = ++stampN; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const a = GRID.get(i * 4096 + j); if (a) for (const c of a) if (c.stamp !== s) { c.stamp = s; if (c.x1 > x0 && c.x0 < x1 && c.z1 > z0 && c.z0 < z1) out.push(c); } } return out; }

const I = { mx: 0, my: 0, yaw: 0, sprint: false, jump: false, crouch: false, jP: false, cP: false, dP: false }; // ввод
const W = { x: 0, z: 0, on: false };                                                                             // желаемое направление
const P = {
  x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, h: HSTAND, st: 'air', t: 0, yaw: 0, gcol: null,
  coy: 0, jb: 0, cb: 0, stun: 0, air: 0, slideCd: 0, dashCd: 0, dashT: 0, dash: true, kickT: 0, slam: false, cEdge: false, dEdge: false,
  wn: [0, 0], wt: [0, 0], wa: 0, wb: null, wCd: 0, wLast: null, wLastN: '', wCoy: 0, climbs: 0, wOff: 0,
  sx: 0, sz: 0, spd: 0, ceil: false, slid: false, m: null, vaultK: 0, squash: 0, landK: 0,
  flow: 0, combo: 0, comboT: 0, last: '', score: 0, alive: true, top: 0, sb: 0, pvx: 0, pvz: 0, rs: 9, perfT: 9, pad: null
};
const RUN = { t: 0, on: false, cp: 0, falls: 0, tricks: 0, best: 0, vmax: 0, done: false, splits: [], id: 0 };
const near = [];
const FX = {};                     // события для звука и частиц; физика работает и без них
const emit = (n, ...a) => { if (FX[n]) FX[n](...a); };

const over = (b, x, y, z, h) => x + HW > b.x0 && x - HW < b.x1 && z + HW > b.z0 && z - HW < b.z1 && y + h > b.y0 + 1e-4 && y < b.y1 - 1e-4;
function free(x, y, z, h, skip) { for (const b of near) if (b !== skip && over(b, x, y, z, h)) return false; return true; }
const hspd = () => Math.hypot(P.vx, P.vz);
const setSt = s => { P.st = s; P.t = 0; };

function trick(name, gain, silent) {
  const same = P.last === name; P.combo++; P.comboT = 2.8; P.last = name; RUN.tricks++;
  P.flow = Math.min(1, P.flow + gain * (same ? .5 : 1) * (1 + Math.min(P.combo, 10) * .04)); P.score += Math.round(100 * (same ? .5 : 1) * P.combo); RUN.best = Math.max(RUN.best, P.combo);
  if (!silent) emit('trick', name, P.combo);
}

/* Горизонтальный сдвиг по одной оси; невысокие ступени перешагиваем */
function axis(ax, d, step) {
  if (!d) return null; P[ax] += d; let hit = null;
  for (const b of near) if (over(b, P.x, P.y, P.z, P.h)) {
    if (b.bounce && b.y1 - P.y < .32) { if (P.vy <= 0) P.y = b.y1; continue; } // полотно козырька колышется: оно подбрасывает, но не отталкивает вбок
    if (step > 0 && b.y1 - P.y <= step && free(P.x, b.y1 + .002, P.z, P.h)) { P.y = b.y1; continue; }
    /* задел угол плечом — обтекаем его, а не теряем разбег */
    const o = ax === 'x' ? 'z' : 'x', a = P[o] + HW - b[o + '0'], c = b[o + '1'] - (P[o] - HW), m = Math.min(a, c);
    if (m < (P.st === 'air' ? .5 : .24) && Math.abs(P['v' + ax]) > Math.max(5, Math.abs(P['v' + o]))) { const was = P[o]; P[o] += a < c ? -a - .002 : c + .002; if (free(P.x, P.y, P.z, P.h)) continue; P[o] = was; }
    hit = b; P[ax] = d > 0 ? b[ax + '0'] - HW - .001 : b[ax + '1'] + HW + .001;
  }
  return hit;
}
function moveXZ(dt, step) {
  const hx = axis('x', P.vx * dt, step), hz = axis('z', P.vz * dt, step);
  if (hx) P.vx = 0; if (hz) P.vz = 0; return hx || hz;
}
function support(snap) { let best = null; for (const b of near) if (P.x + HW > b.x0 && P.x - HW < b.x1 && P.z + HW > b.z0 && P.z - HW < b.z1 && b.y1 <= P.y + .03 && b.y1 >= P.y - snap && (!best || b.y1 > best.y1)) best = b; if (best) P.y = best.y1; return best; }

/* Луч тела против расширенных коллайдеров: первый удар по направлению */
function sweep(dx, dz, dist, y0, y1) {
  let best = null;
  for (const b of near) {
    if (b.y1 <= y0 || b.y0 >= y1) continue;
    let tE = -1e9, tX = 1e9, nx = 0, nz = 0;
    const ax = b.x0 - HW, bx = b.x1 + HW, az = b.z0 - HW, bz = b.z1 + HW;
    if (Math.abs(dx) < 1e-6) { if (P.x <= ax || P.x >= bx) continue; } else { let a = (ax - P.x) / dx, c = (bx - P.x) / dx; if (a > c) { const t = a; a = c; c = t; } if (a > tE) { tE = a; nx = -Math.sign(dx); nz = 0; } tX = Math.min(tX, c); }
    if (Math.abs(dz) < 1e-6) { if (P.z <= az || P.z >= bz) continue; } else { let a = (az - P.z) / dz, c = (bz - P.z) / dz; if (a > c) { const t = a; a = c; c = t; } if (a > tE) { tE = a; nx = 0; nz = -Math.sign(dz); } tX = Math.min(tX, c); }
    if (tE >= tX || tX < 0 || tE > dist || tE < -.25) continue;
    if (!best || tE < best.tE) best = { b, tE, tX, nx, nz };
  }
  return best;
}

function jump(k = 1) {
  P.vy = T_.jump * k; P.jb = 0; P.coy = 0; P.air = 0; P.h = HSTAND; P.slam = false; setSt('air'); P.jumped = true; P.landK = 0; P.top = P.y; emit('jump');
}
function startSlide(sp) {
  setSt('slide'); P.h = HLOW; P.cb = 0; P.slid = false; const n = sp || hspd(), ds = P.slideCd <= 0 ? 2.6 : 0; P.slideCd = .7;
  const l = Math.max(n + ds, 9), s = hspd() || 1, dx = hspd() > .5 ? P.vx / s : W.x, dz = hspd() > .5 ? P.vz / s : W.z; P.vx = dx * l; P.vz = dz * l; emit('slide');
}
function wallKick() {
  const [nx, nz] = P.wn, [tx, tz] = P.wt, a = Math.max(P.wa, 9), wAlong = W.on ? W.x * tx + W.z * tz : 1, wOut = W.on ? W.x * nx + W.z * nz : 0;
  const k = wAlong < -.3 ? .15 : wOut > .85 ? .45 : 1, out = T_.kickOut * (wOut > .85 ? 1.35 : 1);
  P.vx = nx * out + tx * a * k; P.vz = nz * out + tz * a * k; P.vy = T_.kickUp; P.jb = 0; P.wCoy = 0; P.kickT = .16; P.dash = true; P.climbs = 0; P.air = 0; P.jumped = true; P.wCd = .5;
  P.x += nx * .02; P.z += nz * .02; setSt('air'); trick('WALL KICK', .14); emit('kick', nx, nz);
}

/* Край в пределах досягаемости рук */
function tryLedge(hit) {
  let dx, dz; const s = hspd(); if (W.on) { dx = W.x; dz = W.z; } else if (s > 1) { dx = P.vx / s; dz = P.vz / s; } else return false;
  for (const [ax, az] of [[Math.sign(dx) * (Math.abs(dx) > .36), 0], [0, Math.sign(dz) * (Math.abs(dz) > .36)]]) {
    if (!ax && !az) continue;
    const reach = .34, c = [];
    for (const b of near) {
      const top = b.y1 - P.y; if (top <= .28 || top > 2.46 || b.bounce) continue;
      const gap = ax ? (ax > 0 ? b.x0 - (P.x + HW) : P.x - HW - b.x1) : (az > 0 ? b.z0 - (P.z + HW) : P.z - HW - b.z1); if (gap > reach || gap < -.3) continue;
      const u = ax ? P.z : P.x, u0 = ax ? b.z0 : b.x0, u1 = ax ? b.z1 : b.x1; if (u < u0 - .24 || u > u1 + .24) continue;
      c.push([b, top, gap, u0, u1]);
    }
    c.sort((a, b) => b[1] - a[1]);
    for (const [b, top, gap, u0, u1] of c) {
      if (P.vy > 3.2 && !(gap < .16 && top > P.vy * P.vy / 60 + .1 && top < 2.15)) continue;
      const wide = u1 - u0 > .4, tx = ax ? (ax > 0 ? b.x0 : b.x1) + ax * .3 : wide ? clamp(P.x, u0 + .12, u1 - .12) : P.x, tz = az ? (az > 0 ? b.z0 : b.z1) + az * .3 : wide ? clamp(P.z, u0 + .12, u1 - .12) : P.z;
      if (!free(tx, b.y1 + .01, tz, 1.0) || !free(P.x, Math.max(P.y, b.y1 - .5), P.z, 1.0, b)) continue;
      startMantle(tx, b.y1, tz, ax, az, top); return true;
    }
  }
  return false;
}
function startMantle(x, y, z, ax, az, top) {
  P.m = { x0: P.x, y0: P.y, z0: P.z, x1: x, y1: y, z1: z, ax, az, sp: Math.max(hspd(), P.spd * .92, 7), T: .13 + top * .075 };
  P.vx = P.vy = P.vz = 0; P.slam = false; setSt('mantle'); emit('grab');
}
/* Стена рядом с телом */
function touchWall(nx, nz, dist) {
  let best = null, bg = dist;
  for (const b of near) {
    if (b.y0 > P.y + .4 || b.y1 < P.y + 1.62 || b.bounce) continue;
    const g = nx ? (nx > 0 ? P.x - HW - b.x1 : b.x0 - P.x - HW) : (nz > 0 ? P.z - HW - b.z1 : b.z0 - P.z - HW); if (g > bg || g < -.2) continue;
    const u = nx ? P.z : P.x; if (u < (nx ? b.z0 : b.x0) - .05 || u > (nx ? b.z1 : b.x1) + .05) continue;
    if ((nx ? b.z1 - b.z0 : b.x1 - b.x0) < 1.1) continue;
    best = b; bg = g;
  }
  return best;
}
function tryWall() {
  if (P.slam) return false; const s = hspd();
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const into = -(P.pvx * nx + P.pvz * nz), wi = W.on ? -(W.x * nx + W.z * nz) : 0; if (into < -1.5 || wi < -.4) continue;
    const press = into > .6 || wi > .3, along = Math.abs(P.pvz * nx - P.pvx * nz); if (!press && (along < 7.5 || P.vy > 8)) continue; // впритирку вдоль стены цепляемся и без нажатия в неё
    const b = touchWall(nx, nz, press ? .14 : .26); if (!b) continue;
    const id = nx + ',' + nz; if (P.wLast === b && P.wLastN === id && P.wCd > 0) continue;
    let tx = -nz, tz = nx, a = P.pvx * tx + P.pvz * tz; if (a < 0) { tx = -tx; tz = -tz; a = -a; }
    const total = Math.hypot(P.pvx, P.pvz);
    if (a > 4.2 && a > into * .5 && !(P.wLast === b && P.wLastN === id)) {
      P.wn = [nx, nz]; P.wt = [tx, tz]; P.wb = b; P.wLast = b; P.wLastN = id; P.wa = Math.max(total * .98, 11.5) + .6;
      P.vy = P.vy > 0 ? Math.max(P.vy * .5, 4.6) : P.vy > -27 ? 4.4 : P.vy * .25; P.wOff = 0; P.climbs = 0; snapWall(b, nx, nz); setSt('wall'); trick('WALL RUN', .09); emit('wallOn', nx, nz); return true;
    }
    if (wi > .55 && P.climbs < 1 && P.vy > -15) {
      P.wn = [nx, nz]; P.wt = [tx, tz]; P.wb = b; P.wa = 0; if (P.vy < 8.4) { P.vy = 8.8; P.climbs = 1; P.wLast = b; P.wLastN = id; snapWall(b, nx, nz); P.vx = P.vz = 0; setSt('climb'); emit('wallOn', nx, nz); return true; }
    }
  }
  return false;
}
function snapWall(b, nx, nz) { if (nx) P.x = nx > 0 ? b.x1 + HW + .004 : b.x0 - HW - .004; else P.z = nz > 0 ? b.z1 + HW + .004 : b.z0 - HW - .004; }

function land(b, imp) {
  P.vy = 0; P.gcol = b; P.y = b.y1; P.air = 0; P.dash = true; P.climbs = 0; P.wLast = null; P.wCoy = 0; const slam = P.slam, sp = hspd(); P.slam = false; P.jumped = false;
  const wantRoll = P.cb > 0 || I.crouch || (P.sb > 0);
  const drop = P.top - P.y; P.top = P.y;
  if (b.bounce && !(I.crouch && !slam)) { // полотно прогибается вместе с бегуном и выстреливает из нижней точки
    P.pad = { b, slam, A: clamp(imp, 9, 34) * .0085, T: .1, boost: P.jb > 0 || I.jump }; P.jb = 0; setSt('press'); emit('pad', b, imp); return;
  }
  const perf = drop > 3.4 && P.cb > .2 && imp > 18 && (sp > 2.5 || W.on);
  P.landK = imp; emit('land', b, imp, slam, wantRoll, perf);
  if ((slam || (wantRoll && imp > 14)) && (sp > 2.5 || W.on)) { startRoll(sp, imp > T_.hardV || slam, perf); return; }
  setSt('ground');
  if (slam) { P.stun = .16; P.vx *= .2; P.vz *= .2; P.squash = 1; trick('SLAM', .06); return; }
  if (imp > T_.hardV) { P.stun = .34; P.vx *= .3; P.vz *= .3; P.flow *= .45; P.combo = 0; P.squash = 1.25; emit('hurt'); }
  else if (imp > T_.midV) { P.vx *= .96; P.vz *= .96; P.squash = .75; } else P.squash = Math.max(P.squash, clamp(imp / 34, .15, .5));
}
/* Перекат. Нажал в последние 0.14 с перед жёстким касанием — идеальное приземление: скорость растёт */
function startRoll(sp, hard, perf) {
  setSt('roll'); P.h = HLOW + .15; P.cb = 0; P.sb = 0; if (sp < 2.5) { P.vx = W.x * 9; P.vz = W.z * 9; } P.rs = Math.max(sp + (perf ? 1.6 : .5), 9.5);
  if (perf) { P.perfT = 0; trick('PERFECT LANDING', .2); } else trick('ROLL', hard ? .15 : .08); emit('roll', perf);
}

/* Перемах, запрыгивание и подтягивание с земли */
function tryFront(sp) {
  const s = hspd(); if (s < 1.2 || !W.on) return false; const dx = P.vx / s, dz = P.vz / s;
  const h = sweep(dx, dz, .16 + sp * .085, P.y + .44, P.y + HSTAND); if (!h) return false;
  const top = h.b.y1 - P.y, face = -(dx * h.nx + dz * h.nz); if (face < .42) return false;
  const depth = h.tX - h.tE;
  if (top <= 1.3 && top > .5 && sp <= 5 && depth < 1.5 && h.tE < .22) { // медленно: опираемся рукой и перелезаем
    const D = h.tX + .3, ex = P.x + dx * D, ez = P.z + dz * D, k = h.tE + depth / 2;
    if (free(ex, P.y + .3, ez, 1.2) && free(P.x + dx * k, h.b.y1 + .02, P.z + dz * k, 1.0)) {
      P.m = { x0: P.x, y0: P.y, z0: P.z, dx, dz, D, a: .42, b: Math.min(h.tX + .06, D - .05) / D, H: top + .06, v: Math.max(sp, 4.2), T: .3 + top * .14, top: h.b.y1, slow: true, e: h.tE + .34, sf: h.b.surf }; P.vaultK = 3; setSt('vault'); trick('VAULT', .06); emit('vault', h.b.surf); return true;
    }
  }
  if (top <= 1.4 && sp > 5) {
    const D = h.tX + .22 + sp * .05, ex = P.x + dx * D, ez = P.z + dz * D, mx = P.x + dx * (h.tE + Math.min(depth, 1.4) / 2), mz = P.z + dz * (h.tE + Math.min(depth, 1.4) / 2);
    if (depth < 3.1 && free(ex, P.y + .46, ez, 1.0) && free(mx, h.b.y1 + .02, mz, 1.0)) {
      const v = Math.max(sp, 9) + 1.2; P.m = { x0: P.x, y0: P.y, z0: P.z, dx, dz, D, a: Math.max(h.tE - .1, .1) / D, b: Math.min(h.tX + .1, D - .05) / D, H: top + .1, v, T: Math.max(D / v, .17), top: h.b.y1, e: h.tE + .34, sf: h.b.surf };
      P.vaultK = depth > 1.75 ? 2 : (P.vaultK === 1 ? 0 : 1); setSt('vault'); trick('VAULT', .1); emit('vault', h.b.surf); return true;
    }
  }
  if (top <= 2.4 && h.tE < .1 + sp * .03) {
    const ax = -h.nx, az = -h.nz, tx = ax ? (ax > 0 ? h.b.x0 : h.b.x1) + ax * .3 : P.x, tz = az ? (az > 0 ? h.b.z0 : h.b.z1) + az * .3 : P.z;
    if (free(tx, h.b.y1 + .01, tz, 1.0) && free(P.x, h.b.y1 - .3, P.z, 1.0, h.b)) { startMantle(tx, h.b.y1, tz, ax, az, top); return true; }
  }
  return false;
}

const ST = {
  ground(dt) {
    P.h = HSTAND; P.stun > 0 && (P.stun -= dt);
    let max = (I.sprint ? T_.sprint : T_.run) + P.flow * T_.flowSpd; if (P.stun > 0) max = 3.4;
    let sp = hspd();
    if (W.on) {
      const dot = sp > .5 ? (P.vx * W.x + P.vz * W.z) / sp : 1;
      if (dot < -.15) { const k = Math.min(1, T_.brake * 1.25 * dt / sp); P.vx += (W.x * 3 - P.vx) * k; P.vz += (W.z * 3 - P.vz) * k; }
      else {
        const k = damp(sp > 12 ? 12 : 18, dt), dx = lerp(sp > .5 ? P.vx / sp : W.x, W.x, k), dz = lerp(sp > .5 ? P.vz / sp : W.z, W.z, k), l = Math.hypot(dx, dz) || 1;
        const ns = sp < max ? Math.min(max, sp + (sp < 9 ? T_.accLow : sp < T_.sprint ? T_.accHigh : 10) * dt) : Math.max(max, sp - (P.stun > 0 ? 90 : I.sprint ? 5 : 11) * dt);
        P.vx = dx / l * ns; P.vz = dz / l * ns;
      }
    } else if (sp > 0) { const ns = Math.max(0, sp - T_.brake * dt); P.vx *= ns / sp; P.vz *= ns / sp; }
    sp = hspd();
    if (P.dEdge && W.on && P.dashCd <= 0 && P.stun <= 0) { const n = Math.max(sp + 1.5, 15); P.vx = W.x * n; P.vz = W.z * n; P.dashCd = 1; emit('dash'); }
    if ((P.cEdge || P.cb > 0) && (sp > 3 || W.on) && P.stun <= 0) { startSlide(sp); return; }
    if (P.jb > 0 && P.stun < .2) { jump(); return; }
    if (tryFront(sp)) return;
    const hit = moveXZ(dt, .43); if (hit && hspd() < 1) P.spd = 0;
    const g = support(.36); if (!g) { setSt('air'); P.coy = T_.coyote; P.air = 0; P.vy = 0; P.jumped = false; } else if (g.bounce && g !== P.gcol) { P.top = P.y; land(g, 11); } else P.gcol = g;
  },
  air(dt) {
    P.air += dt; P.h = P.h < HSTAND && !free(P.x, P.y, P.z, HSTAND) ? HLOW : HSTAND;
    if (P.jb > 0) { if (P.coy > 0) { jump(); return; } if (P.wCoy > 0) { wallKick(); return; } }
    if (P.cEdge && !P.slam && P.air > .02) { P.slam = true; P.vy = Math.min(P.vy, -T_.slam); P.vx *= .9; P.vz *= .9; P.coy = 0; emit('slamStart'); }
    if (P.dEdge && P.dash && P.dashCd <= 0 && !P.slam) { const s = hspd(), dx = W.on ? W.x : s > .1 ? P.vx / s : 0, dz = W.on ? W.z : s > .1 ? P.vz / s : 0; if (dx || dz) { const n = Math.max(s + 2, 16.5); P.vx = dx * n; P.vz = dz * n; P.vy = Math.max(P.vy, 1.5); P.dashT = .13; P.dash = false; P.dashCd = .9; P.sb = 0; trick('AIR DASH', .04); emit('dash'); } }
    const s = hspd();
    if (W.on && P.kickT <= 0) { const max = Math.max(s, (I.sprint ? T_.sprint : T_.run) + P.flow * T_.flowSpd * .8), A = T_.air * (s > 1 && (P.vx * W.x + P.vz * W.z) < 0 ? 1.25 : 1); P.vx += W.x * A * dt; P.vz += W.z * A * dt; const n = hspd(); if (n > max) { P.vx *= max / n; P.vz *= max / n; } }
    else if (!W.on) { const k = Math.exp(-.7 * dt); P.vx *= k; P.vz *= k; }
    if (P.dashT > 0) P.dashT -= dt; else P.vy -= (P.vy > 0 && (I.jump || !P.jumped || P.kickT > 0) ? T_.gUp : T_.gDown) * dt;
    P.vy = Math.max(P.vy, P.slam ? -T_.vMax - 6 : -T_.vMax);
    P.pvx = P.vx; P.pvz = P.vz;
    const hit = moveXZ(dt, P.vy < 3 ? .5 : 0);
    if (vertical(dt)) return;
    if (P.air > .05 || hit) { if (!P.slam && tryLedge(hit)) return; if (P.air > .07 && P.coy <= 0 && tryWall()) return; }
    if (hit) { /* скользим вдоль стены */ }
  },
  wall(dt) {
    const [nx, nz] = P.wn, [tx, tz] = P.wt; const max = T_.wallMax + P.flow * .3;
    if (P.jb > 0) { wallKick(); return; }
    P.wa = Math.max(P.wa - 1.2 * dt, 10); P.vy -= (P.t < .42 ? 9.5 : 27) * dt; P.vx = tx * P.wa; P.vz = tz * P.wa;
    if (P.cEdge) { P.vx += nx * 3; P.vz += nz * 3; leaveWall(); P.slam = true; P.vy = -T_.slam; emit('slamStart'); return; }
    const o = W.on ? W.x * nx + W.z * nz : 0; P.wOff = o > .7 ? P.wOff + dt : 0;
    const hit = moveXZ(dt, 0); if (vertical(dt)) return;
    if (hit) { P.pvx = tx * P.wa; P.pvz = tz * P.wa; P.spd = P.wa; if (tryLedgeDir(tx, tz)) return; leaveWall(); return; }
    P.vx = tx * P.wa; P.vz = tz * P.wa;
    if (W.on && -(o) > .25 && tryLedgeDir(-nx, -nz)) return;
    if (!touchWall(nx, nz, .1) || P.t > max || P.vy < -9 || P.wOff > .09) leaveWall();
  },
  climb(dt) {
    const [nx, nz] = P.wn; if (P.jb > 0) { P.wa = 0; P.vx = P.vz = 0; const k = T_.kickOut * 1.1; P.vx = nx * k; P.vz = nz * k; P.vy = T_.kickUp; P.jb = 0; P.kickT = .16; P.wCd = .5; P.jumped = true; P.air = 0; setSt('air'); trick('WALL KICK', .12); emit('kick', nx, nz); return; }
    if (P.cEdge) { leaveWall(); P.slam = true; P.vy = -T_.slam; return; }
    P.vy -= 21 * dt; P.vx = P.vz = 0; if (vertical(dt)) return;
    if (tryLedgeDir(-nx, -nz)) return;
    if (!touchWall(nx, nz, .1) || P.vy < 0 || !W.on || (W.x * nx + W.z * nz) > .2) { leaveWall(); P.vx = -nx * 1.5; P.vz = -nz * 1.5; }
  },
  slide(dt) {
    let sp = hspd(); const low = !free(P.x, P.y + .01, P.z, HSTAND); if (low && !P.slid) { P.slid = true; trick('SLIDE', .11); }
    sp = Math.max(0, sp - (P.t < .3 ? 1.5 : 8) * dt); if (low && W.on) sp = Math.max(sp, 6.5);
    const s = hspd() || 1; let dx = P.vx / s, dz = P.vz / s; if (W.on) { const k = damp(3.6, dt); dx = lerp(dx, W.x, k); dz = lerp(dz, W.z, k); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } P.vx = dx * sp; P.vz = dz * sp;
    P.h = HLOW;
    if (P.jb > 0 && !low) { jump(1.02); return; }
    if (!low && P.t > .26 && (!I.crouch || sp < 5 || P.t > 1.15)) { P.h = HSTAND; setSt('ground'); return; }
    if (moveXZ(dt, .3) && !low) { P.h = HSTAND; setSt('ground'); }
    const g = support(.36); if (!g) { setSt('air'); P.coy = T_.coyote; P.air = 0; P.vy = 0; P.jumped = false; } else P.gcol = g;
  },
  roll(dt) {
    const s = hspd() || 1; let dx = P.vx / s, dz = P.vz / s; if (W.on) { const k = damp(6, dt); dx = lerp(dx, W.x, k); dz = lerp(dz, W.z, k); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } P.vx = dx * P.rs; P.vz = dz * P.rs; P.h = HLOW + .15;
    const low = !free(P.x, P.y + .01, P.z, HSTAND);
    if (P.jb > 0 && P.t > .16 && !low) { jump(); return; }
    if (P.t > .4) { if (low) { startSlide(P.rs); return; } P.h = HSTAND; setSt('ground'); return; }
    if (moveXZ(dt, .43)) P.rs = Math.max(hspd(), 6); const g = support(.36); if (!g) { setSt('air'); P.coy = T_.coyote; P.air = 0; P.vy = 0; P.jumped = false; } else P.gcol = g;
  },
  vault(dt) {
    const m = P.m, t = Math.min(1, P.t / m.T), u = m.slow ? lerp(t, sstep(.18, 1, t), .8) : t; P.x = m.x0 + m.dx * m.D * u; P.z = m.z0 + m.dz * m.D * u; P.vx = m.dx * m.v; P.vz = m.dz * m.v;
    P.y = Math.max(m.y0, m.y0 + m.H * sstep(0, m.a, m.slow ? t : u) * (1 - sstep(m.b, 1.02, u)));
    if (t >= 1) { P.y = Math.max(P.y, m.y0); P.h = HSTAND; P.vy = 0; const g = support(.4); if (g) { P.gcol = g; setSt('ground'); } else { setSt('air'); P.coy = T_.coyote + .03; P.air = 0; P.vy = 0; P.jumped = false; } P.dash = true; }
  },
  mantle(dt) {
    const m = P.m, t = Math.min(1, P.t / m.T), a = 1 - Math.pow(1 - sat(t / .72), 2.2), b = sstep(.42, 1, t); P.y = lerp(m.y0, m.y1, a); P.x = lerp(m.x0, m.x1, b); P.z = lerp(m.z0, m.z1, b);
    if (t >= 1) { P.y = P.top = m.y1; const s = Math.min(m.sp, 15), d = W.on && W.x * m.ax + W.z * m.az > .2 ? [W.x, W.z] : [m.ax, m.az]; P.vx = d[0] * s; P.vz = d[1] * s; P.vy = 0; P.dash = true; P.climbs = 0; P.wLast = null; P.h = HSTAND; const low = !free(P.x, P.y + .01, P.z, HSTAND); trick('MANTLE', .08); const g = support(.1); P.gcol = g; if (low) { startSlide(s); } else setSt('ground'); }
  }
};
ST.press = dt => {
  const p = P.pad, b = p.b, t = Math.min(1, P.t / p.T), r = b.ref; if (P.jb > 0) { p.boost = true; P.jb = 0; } if (I.jump) p.boost = true;
  const s = hspd(); if (W.on && s < 9) { P.vx = lerp(P.vx, W.x * 9, damp(26, dt)); P.vz = lerp(P.vz, W.z * 9, damp(26, dt)); }
  r.d = -Math.sin(t * PI) * p.A; r.v = 0; r.sync(); P.y = b.y1; P.h = HSTAND; { const vx = P.vx, vz = P.vz, k = .5; P.vx *= k; P.vz *= k; const hit = moveXZ(dt, 0); if (P.vx || !hit) P.vx = vx; if (P.vz || !hit) P.vz = vz; } P.y = b.y1; // ноги упёрлись в полотно: сдвиг вперёд вдвое меньше, скорость сохраняется
  if (t >= 1 || P.x < b.x0 - HW || P.x > b.x1 + HW || P.z < b.z0 - HW || P.z > b.z1 + HW) {
    r.d = 0; r.v = 5.2; r.tv = clamp((P.x - r.cx) * .5, -1, 1); r.sync(); P.y = P.top = r.y; P.vy = b.bounce * (p.slam ? 1.14 : 1) + (p.boost ? 1.6 : 0); P.jumped = false; P.kickT = 0; P.coy = 0; P.air = 0; setSt('air'); trick(p.slam ? 'SLAM BOUNCE' : 'BOUNCE', .12); emit('bounce', 15);
  }
};
/* Пружинящие козырьки: прогиб считается вместе с физикой, коллайдер едет за полотном */
function stepPads(dt) {
  for (const b of BOUNCERS) {
    if (P.st === 'press' && P.pad.b === b.col) continue;
    const load = P.st !== 'air' && P.gcol === b.col ? -.07 : 0; if (Math.abs(b.d - load) < 5e-4 && Math.abs(b.v) < .004) { if (b.d !== load) { b.d = load; b.v = 0; b.sync(); } continue; }
    b.v += (-(b.d - load) * 620 - b.v * 9) * dt; b.d = clamp(b.d + b.v * dt, -.34, .2); b.sync();
  }
}
function leaveWall() { setSt('air'); P.air = .02; P.wCoy = .17; P.wCd = .45; P.jumped = false; }
function tryLedgeDir(dx, dz) { const a = W.x, b = W.z, o = W.on; W.x = dx; W.z = dz; W.on = true; P.spd = Math.max(P.spd, P.wa); const r = tryLedge(true); W.x = a; W.z = b; W.on = o; return r; }
/* Вертикальное движение со сквозной проверкой: пол и потолок */
function vertical(dt) {
  const ny = P.y + P.vy * dt; let best = null;
  if (P.vy <= 0) {
    for (const b of near) if (P.x + HW > b.x0 && P.x - HW < b.x1 && P.z + HW > b.z0 && P.z - HW < b.z1 && b.y1 <= P.y + .05 && b.y1 >= ny && (!best || b.y1 > best.y1)) best = b;
    if (best) { land(best, -P.vy); return true; } P.y = ny;
  } else {
    for (const b of near) if (P.x + HW > b.x0 && P.x - HW < b.x1 && P.z + HW > b.z0 && P.z - HW < b.z1 && b.y0 >= P.y + P.h - .06 && b.y0 <= ny + P.h && (!best || b.y0 < best.y0)) best = b;
    if (best) {
      const o = [[P.x + HW - best.x0, 'x', -1], [best.x1 - P.x + HW, 'x', 1], [P.z + HW - best.z0, 'z', -1], [best.z1 - P.z + HW, 'z', 1]].sort((a, b) => a[0] - b[0])[0];
      if (o[0] < .3) { const was = P[o[1]]; P[o[1]] += o[2] * (o[0] + .004); if (free(P.x, P.y, P.z, P.h)) { P.y = ny; return false; } P[o[1]] = was; }
      P.y = Math.max(P.y - .02, best.y0 - P.h - .002); P.vy = Math.min(P.vy, 0);
    } else P.y = ny;
  }
  return false;
}

function step(dt) {
  stepPads(dt); P.ox = P.x; P.oy = P.y; P.oz = P.z;
  if (!P.alive) { P.vy = Math.max(P.vy - T_.gDown * dt, -T_.vMax); P.x += P.vx * dt; P.z += P.vz * dt; const y = P.y; P.y += P.vy * dt; if (y > 0 && P.y <= 0) emit('plunge'); return; }
  if (I.jP) { P.jb = T_.buffer; I.jP = false; } P.cEdge = I.cP; if (I.cP) { P.cb = .34; I.cP = false; } P.dEdge = I.dP; if (I.dP) { P.sb = .28; I.dP = false; }
  const sy = Math.sin(I.yaw), cy = Math.cos(I.yaw), wx = I.mx * cy - I.my * sy, wz = -I.mx * sy - I.my * cy, l = Math.hypot(wx, wz); W.on = l > .15; W.x = W.on ? wx / l : 0; W.z = W.on ? wz / l : 0;
  const busy = P.st === 'vault' || P.st === 'mantle'; if (!busy) P.jb -= dt;
  P.coy -= dt; P.cb -= dt; P.sb -= dt; P.slideCd -= dt; P.dashCd -= dt; P.wCd -= dt; P.wCoy -= dt; P.kickT -= dt; P.t += dt; P.perfT += dt; if (P.y > P.top || P.st === 'wall' || P.st === 'climb') P.top = P.y;
  gather(P.x - 3.6, P.x + 3.6, P.z - 3.6, P.z + 3.6, near);
  ST[P.st](dt);
  const sp = hspd(); if (!busy) P.spd = sp > P.spd ? sp : lerp(P.spd, sp, damp(9, dt)); P.squash *= Math.exp(-7 * dt);
  /* поток */
  if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) { P.combo = 0; P.last = ''; } }
  P.flow = clamp(P.flow - (P.comboT > 0 ? .018 : .11) * dt - (sp < 5 && !busy && P.st === 'ground' ? .6 : 0) * dt, 0, 1);
  RUN.vmax = Math.max(RUN.vmax, sp);
  if (P.y < Math.max(.7, CPS[RUN.cp].kill)) die();
}
/* Шаг забега: физика, время до тысячных, чекпоинты. Последний шаг тоже входит в результат */
function runStep() {
  if (!RUN.on && !RUN.done && P.alive && (Math.hypot(I.mx, I.my) > .15 || I.jP || I.dP)) { RUN.on = true; emit('go'); }
  step(DT); if (RUN.on && !RUN.done) RUN.t += DT; if (P.alive) progressCheck();
}
function die() { if (!P.alive) return; P.alive = false; RUN.falls++; setSt('air'); P.slam = false; P.jumped = false; emit('die'); }
function respawn(first) {
  const c = CPS[RUN.cp]; Object.assign(P, { x: c.x, y: c.y + .02, z: c.z, ox: c.x, oy: c.y, oz: c.z, vx: 0, vy: 0, vz: 0, h: HSTAND, t: 0, st: 'ground', yaw: c.yaw, flow: first ? 0 : P.flow * .25, combo: 0, comboT: 0, stun: 0, slam: false, jb: 0, cb: 0, sb: 0, coy: 0, wCoy: 0, kickT: 0, dash: true, climbs: 0, wLast: null, alive: true, spd: 0, squash: 0, pvx: 0, pvz: 0, last: '', gcol: null, top: c.y, pad: null, perfT: 9 });
  I.jP = I.cP = I.dP = false; emit('respawn', c);
}
function progressCheck() { // чекпоинты срабатывают на всей крыше: пропустить нельзя
  for (let i = RUN.cp + 1; i < CPS.length; i++) { const c = CPS[i], r = c.rect; if (P.x > r[0] && P.x < r[1] && P.z > r[2] && P.z < r[3] && P.y > c.y - .5 && P.y < c.y + 8 && P.st !== 'mantle') { RUN.cp = i; RUN.splits[i] = RUN.t; emit('checkpoint', c); } }
  if (!RUN.done && FIN && RUN.cp === CPS.length - 1 && Math.hypot(P.x - FIN.x, P.z - FIN.z) < FIN.r && P.y > FIN.y - .5 && P.y < FIN.y + 1.2 && P.st !== 'air') { RUN.done = true; emit('finish'); }
}
