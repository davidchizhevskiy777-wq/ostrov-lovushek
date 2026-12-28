
/* ---------- 16. Камера от третьего лица ---------- */
const Cam = {
  yaw: 0, pitch: -.13, x: 0, y: 0, z: 0, dist: 4.6, fov: 72, roll: 0, dip: 0, dipV: 0, shake: 0, kick: 0, idle: 9, side: .42, near: [], under: 0, hid: false,
  snap(yaw) { this.yaw = yaw; this.pitch = -.13; this.x = P.x; this.y = P.y + 1.5; this.z = P.z; this.dist = 4.6; this.dip = this.dipV = 0; this.roll = 0; this.under = 0; },
  look(dx, dy) { const s = Prof.d.set; this.yaw -= dx * s.sens; this.pitch = clamp(this.pitch - dy * s.sens * (s.invY ? -1 : 1), -1.25, .85); this.idle = 0; },
  ray(ox, oy, oz, dx, dy, dz, max, r) { gather(Math.min(ox, ox + dx * max) - r, Math.max(ox, ox + dx * max) + r, Math.min(oz, oz + dz * max) - r, Math.max(oz, oz + dz * max) + r, this.near); let best = max; for (const b of this.near) { if (b.nc) continue; let a = 0, c = best, ok = true; for (let k = 0; k < 3; k++) { const o = k ? k > 1 ? oz : oy : ox, d = k ? k > 1 ? dz : dy : dx, lo = (k ? k > 1 ? b.z0 : b.y0 : b.x0) - r, hi = (k ? k > 1 ? b.z1 : b.y1 : b.x1) + r; if (Math.abs(d) < 1e-7) { if (o < lo || o > hi) { ok = false; break; } } else { let t0 = (lo - o) / d, t1 = (hi - o) / d; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } a = Math.max(a, t0); c = Math.min(c, t1); if (a > c) { ok = false; break; } } } if (ok && a < best) best = a; } return best; },
  /* Низкая балка: камера опускается заранее, проходит под ней и поднимается только за ней.
     Возвращает потолок по высоте для точки (x, z) или 1e9 */
  bars(x, z, y, low) {
    let lim = 1e9; for (const b of BARS) { if (Math.abs(b.y0 - 1.12 - y) > 1.4) continue; const dx = Math.max(b.x0 - x, x - b.x1, 0), dz = Math.max(b.z0 - z, z - b.z1, 0), d = Math.hypot(dx, dz); if (d > 4.2) continue; if (!low && !b.hold) continue; b.hold = d < 3.4; lim = Math.min(lim, b.y0 - .30 + Math.max(0, d - .75) * .55); } return lim;
  },
  update(dt, al, R) {
    const S = Prof.d.set, sp = hspd(), px = lerp(P.ox, P.x, al), py = lerp(P.oy, P.y, al), pz = lerp(P.oz, P.z, al); this.idle += dt;
    /* без захвата мыши камера мягко доворачивает за бегуном */
    if (S.align && !Inp.locked && this.idle > .7 && sp > 4 && P.st !== 'wall' && P.st !== 'climb') { const t = Math.atan2(-P.vx, -P.vz), d = angDiff(this.yaw, t); if (Math.abs(d) < 2.4) this.yaw += d * damp(TOUCH ? 2.6 : 2.0, dt); this.pitch = lerp(this.pitch, -.13, damp(1.2, dt)); }
    const low = P.st === 'slide' || P.st === 'roll', h = low ? 1.0 : 1.52; this.x = lerp(this.x, px, damp(24, dt)); this.z = lerp(this.z, pz, damp(24, dt)); this.y = lerp(this.y, py + h, damp(P.vy < -18 ? 26 : 15, dt));
    this.dipV += (-this.dip * 190 - this.dipV * 17) * dt; this.dip = clamp(this.dip + this.dipV * dt, -.5, .3); this.shake *= Math.exp(-7 * dt); this.kick *= Math.exp(-5 * dt);
    const k = sstep(8, 21, sp), port = VIEW.h > VIEW.w, want = (port ? 5.0 : 4.3) + k * 1.1 + (P.vy < -20 ? .6 : 0), cp = Math.cos(this.pitch), fx = -Math.sin(this.yaw) * cp, fy = Math.sin(this.pitch), fz = -Math.cos(this.yaw) * cp, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), base = port ? .16 : .42;
    this.side = lerp(this.side, P.st === 'wall' ? -side() * .62 : base, damp(P.st === 'wall' ? 9 : 2.6, dt)); // у стены плечо камеры уходит от стены
    /* балка впереди и бегун уже в подкате либо под ней — готовимся опуститься */
    let wantU = 0; if (low) { const l = Math.max(sp, 1); for (const b of BARS) if (Math.abs(b.y0 - 1.12 - P.y) < .8) { const dx = Math.max(b.x0 - P.x, P.x - b.x1, 0), dz = Math.max(b.z0 - P.z, P.z - b.z1, 0), ahead = (((b.x0 + b.x1) / 2 - P.x) * P.vx + ((b.z0 + b.z1) / 2 - P.z) * P.vz) / l; if (Math.hypot(dx, dz) < 5.5 && ahead > -1) { b.hold = true; wantU = 1; } } }
    const lim = this.bars(this.lx ?? px, this.lz ?? pz, P.y, wantU > 0); if (lim < 1e8) wantU = 1; else if (!wantU) for (const b of BARS) if (b.hold && Math.hypot(Math.max(b.x0 - px, px - b.x1, 0), Math.max(b.z0 - pz, pz - b.z1, 0)) > 6) b.hold = false;
    this.under = lerp(this.under, wantU, damp(wantU ? 13 : 5, dt));
    const oy = this.y + this.dip, sg = Math.sign(this.side) || 1, sf = sg * Math.max(0, this.ray(this.x, oy, this.z, rx * sg, 0, rz * sg, Math.abs(this.side) + .06, .26) - .06), ox = this.x + rx * sf, oz = this.z + rz * sf, max = this.ray(ox, oy, oz, -fx, -fy, -fz, want + .4, .26);
    const dT = Math.min(want, Math.max(.7, max - .05)); this.dist = dT < this.dist ? lerp(this.dist, dT, damp(40, dt)) : lerp(this.dist, dT, damp(5, dt)); const D = Math.min(this.dist, Math.max(.7, max - .02));
    const s = this.shake * .09 * S.shake, t = U.time.value; let cx = ox - fx * D, cy = oy - fy * D + .18, cz = oz - fz * D;
    if (this.under > .01) { const top = Math.min(lim, P.y + 1.0 + 1.2 * (1 - this.under)); if (cy > top) cy = lerp(cy, top, sat(this.under * 1.25)); if (lim < 1e8 && this.under > .5) cy = Math.min(cy, Math.max(lim, P.y + .5)); cy = Math.max(cy, P.y + .45); }
    /* последняя страховка: ближняя плоскость кадра не должна задевать стену */
    gather(cx - .3, cx + .3, cz - .3, cz + .3, this.near); for (let n = 0; n < 2; n++) for (const b of this.near) { if (b.nc) continue; const m = .27, x0 = cx - b.x0 + m, x1 = b.x1 + m - cx, y0 = cy - b.y0 + m, y1 = b.y1 + m - cy, z0 = cz - b.z0 + m, z1 = b.z1 + m - cz, e = Math.min(x0, x1, y0, y1, z0, z1); if (e <= 0) continue; if (e === x0) cx -= e; else if (e === x1) cx += e; else if (e === z0) cz -= e; else if (e === z1) cz += e; else if (e === y1) cy += e; else cy -= e; }
    this.lx = cx; this.lz = cz; camera.position.set(cx + Math.sin(t * 71) * s, cy + Math.sin(t * 93) * s, cz + Math.cos(t * 83) * s);
    const wr = P.st === 'wall' ? side() * .115 : clamp(-(R ? R.turn : 0) * .006, -.03, .03); this.roll = lerp(this.roll, REDUCED ? 0 : wr, damp(9, dt));
    camera.rotation.set(this.pitch * (1 - this.under * .6) + this.dip * .1 * Math.min(1, S.shake) - (P.vy < -14 ? sstep(14, 40, -P.vy) * .16 : 0), this.yaw, this.roll, 'YXZ');
    const fov = S.dynFov ? 70 + k * 15 + P.flow * 7 + this.kick * 7 : 74; this.fov = lerp(this.fov, fov, damp(6, dt)); this.setFov(this.fov); this.hid = D < .85;
  },
  setFov(f) { camera.fov = camera.aspect < 1 ? clamp(f * 1.16, 60, 104) : f; camera.updateProjectionMatrix(); },
  /* Меню: камера плывёт по дуге вокруг бегуна на краю крыши. Полёт после «ИГРАТЬ» — из этой точки за спину */
  spot: null, m: { p: V3(0, 0, 0), l: V3(0, 0, 0), f: 40 },
  menu(t, o = {}) {
    const s = this.spot, port = camera.aspect < 1, a = s.a0 + (port ? .20 : 0) + Math.sin(t * .11) * .10 + (o.da || 0), r = (port ? 5.8 : 4.4) + Math.sin(t * .083 + 1) * .35, y = s.y + (port ? .75 : .52) + Math.sin(t * .13) * .16, sh = port ? 0 : (o.shift ?? 1.36), m = this.m;
    m.p.set(s.x + Math.sin(a) * r, y, s.z + Math.cos(a) * r); m.l.set(s.x + Math.cos(a) * -sh, s.y + (port ? .95 : 1.06), s.z - Math.sin(a) * -sh); m.f = port ? 52 : 44; camera.position.copy(m.p); camera.up.set(0, 1, 0); camera.lookAt(m.l); camera.fov = m.f; camera.updateProjectionMatrix();
  }
};
