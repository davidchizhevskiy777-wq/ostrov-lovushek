
/* ---------- 12. Экипировка и фабрика бегунов ---------- */
const ITEMS = {
  zakat: { slot: 'scarf', n: '«Закат»', price: 10, d: 'Золото, коралл и пурпур: цвет крыш в последний час солнца' },
  okean: { slot: 'scarf', n: '«Океан»', price: 20, d: 'Глубокая бирюза с белыми гребнями волн' },
  neon: { slot: 'scarf', n: '«Неоновый импульс»', price: 30, d: 'Чёрная ткань со светящимися дорожками, пульс виден в тени' },
  asfalt: { slot: 'shoes', n: '«Асфальт»', price: 20, d: 'Высокий серый ботинок с грубым протектором' },
  liniya: { slot: 'shoes', n: '«Красная линия»', price: 35, d: 'Белый верх, красные полосы, поднятый задник' },
  foton: { slot: 'shoes', n: '«Фотон»', price: 50, d: 'Подошва светится, на пятке стабилизаторы' },
  kurier: { slot: 'pack', n: '«Курьер»', price: 25, d: 'Горчичный роллтоп со светоотражающей полосой' },
  tehno: { slot: 'pack', n: '«Техно»', price: 40, d: 'Жёсткий корпус, экран эквалайзера и две антенны' },
  karbon: { slot: 'pack', n: '«Карбон»', price: 60, d: 'Обтекаемая капля из карбона с соплами' },
  vozduh: { slot: 'fx', n: '«Воздушный след»', price: 25, d: 'Длинные белые ленты и закрученный поток' },
  iskry: { slot: 'fx', n: '«Солнечные искры»', price: 45, d: 'Золотые искры сыплются из-под ног и тянутся следом' },
  tok: { slot: 'fx', n: '«Электрический поток»', price: 70, d: 'Ломаные молнии вдоль рук и ног, разряд при ударе о стену' }
};
const ITEM_IDS = Object.keys(ITEMS), SLOT_N = { scarf: 'Шарфы', shoes: 'Кроссовки', pack: 'Рюкзаки', fx: 'Эффекты' };
const SHOES = {
  asfalt: { mat: 'r_tech', body: 0x5a6068, toe: 0x2b2f35, sole: 0x24272c, lace: 0xd9a441, cuff: 0x3a3f46, hi: 1, strap: 0x2b2f35, tread: 0x111317, heel: 0x2b2f35, tongue: 0x474c54, stripe: 0x8b929b, stripeMat: 'r_rub', nstripe: 1 },
  liniya: { mat: 'r_tech', body: 0xf5f3ef, toe: 0xf5f3ef, sole: 0xd81f22, lace: 0xd81f22, cuff: 0x17191d, heel: 0xd81f22, tongue: 0xd81f22, stripe: 0xe32326, stripeMat: 'r_rub', nstripe: 3, tread: 0xf5f3ef, fin: 0xd81f22 },
  foton: { mat: 'r_tech', body: 0x1c2030, toe: 0x10131f, sole: 0x0e1018, glow: 0x7a5cff, lace: 0x5ff2ea, cuff: 0x10131f, heel: 0x10131f, tongue: 0x2a2f48, stripe: 0x5ff2ea, stripeMat: 'r_glow', nstripe: 3, fin: 0x5ff2ea, hi: 1, strap: 0x7a5cff }
};
/* Ткань шарфа: рисунок вдоль ленты, у неона — отдельная карта свечения */
const Cloths = new Map();
function clothMat(id) {
  if (Cloths.has(id)) return Cloths.get(id);
  const w = 96, h = 512, C = cv(w, h), g = C.getContext('2d'), R = mulberry(id.length * 91 + id.charCodeAt(0)); let E = null;
  const grad = (...a) => { const q = g.createLinearGradient(0, 0, 0, h); a.forEach((c, i) => q.addColorStop(i / (a.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); };
  if (id === 'iskra') { grad('#ff5a26', '#ff4a18', '#e63c10'); g.fillStyle = '#fff1de'; g.fillRect(0, h - 78, w, 12); g.fillRect(0, h - 54, w, 6); }
  else if (id === 'zakat') { grad('#ffc24a', '#ff8a3a', '#ef4a4c', '#a82b6e', '#4b2474'); g.fillStyle = 'rgba(255,240,200,.95)'; g.beginPath(); g.arc(w / 2, h * .30, 25, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,220,150,.55)'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, h * .42 + i * 26); g.quadraticCurveTo(w / 2, h * .42 + i * 26 - 12, w, h * .42 + i * 26); g.stroke(); } }
  else if (id === 'okean') { grad('#0e3f66', '#0f6d86', '#1ba6a6', '#0c4a70'); for (let i = 0; i < 15; i++) { const y = i * 36 + 8; g.strokeStyle = i % 3 ? 'rgba(170,240,235,.5)' : 'rgba(255,255,255,.95)'; g.lineWidth = i % 3 ? 3 : 6; g.beginPath(); for (let x = -8; x <= w + 8; x += 4) g.lineTo(x, y + Math.sin(x / w * TAU + i * .7) * 8); g.stroke(); } }
  else if (id === 'neon' || id === 'ribbon') {
    const k = id === 'neon'; grad(k ? '#0e0f16' : '#0c1a33', k ? '#171927' : '#12294e', k ? '#0e0f16' : '#0c1a33'); E = cv(w, h); const e = E.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
    const L = (c, f, lw) => { for (const q of [g, e]) { q.strokeStyle = c; q.lineWidth = lw; q.beginPath(); f(q); q.stroke(); } };
    if (k) { for (let i = 0; i < 12; i++) { let x = 10 + (i % 4) * 25, y = (i * 43) % h; L(i % 2 ? '#ff3d9a' : '#33f0e4', q => { q.moveTo(x, y); q.lineTo(x, y + 40); q.lineTo(x + (i % 3 - 1) * 20, y + 60); q.lineTo(x + (i % 3 - 1) * 20, y + 110); }, 5); for (const q of [g, e]) { q.fillStyle = i % 2 ? '#ff3d9a' : '#33f0e4'; q.beginPath(); q.arc(x, y, 6, 0, TAU); q.fill(); } } } else L('#25d8d0', q => { q.moveTo(8, 0); q.lineTo(8, h); q.moveTo(w - 8, 0); q.lineTo(w - 8, h); }, 8);
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(R() * w, R() * h, 1, 9); } // плетение
  for (const x of [0, w - 5]) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 5, h); }
  const m = new THREE.MeshStandardMaterial({ map: toTex(C, { srgb: true, keep: true }), side: THREE.DoubleSide, roughness: .78, metalness: 0 }); if (E) { m.emissiveMap = toTex(E, { srgb: true, keep: true }); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 2.4; }
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; m.customProgramCacheKey = () => 'cloth'; Cloths.set(id, m); return m;
}
/* Гибкая лента: верле-нить, три вершины поперёк, расчёт в системе бегуна — на низком FPS не растягивается */
class Strip {
  constructor(o) {
    Object.assign(this, { n: 13, seg: .075, w0: .05, w1: .075, joint: 'neck', at: [0, 0, .08], drift: 0, spread: 0 }, o); this.p = Array.from({ length: this.n }, () => ({ p: V3(0, 0, 0), q: V3(0, 0, 0) })); this.ph = Math.random() * 9;
    const n = this.n, g = new THREE.BufferGeometry(), I = [], uv = []; for (let i = 0; i < n; i++) { for (const u of [0, .5, 1]) uv.push(u, 1 - i / (n - 1)); if (i < n - 1) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
    this.m = new THREE.Mesh(g, o.mat); this.m.frustumCulled = false; this.m.castShadow = true; this.m.receiveShadow = true;
  }
  anchor(R, out) { return R.J[this.joint].localToWorld(out.set(...this.at)); }
  reset(R) { this.anchor(R, _a); this.p.forEach((s, i) => { s.p.copy(_a); s.p.y -= i * this.seg * .9; s.p.addScaledVector(_z(R), i * .02); s.q.copy(s.p); }); this.draw(R); }
  tick(R, S, dt) {
    const N = this.p, h = clamp(dt, .001, .033), sp = Math.hypot(S.vx, S.vz), t = R.idle * 1 + this.ph, wx = 1.5, wz = .8, back = _z(R).clone(); this.anchor(R, _a); _d.subVectors(_a, N[0].p); for (let i = 1; i < N.length; i++) { N[i].p.add(_d); N[i].q.add(_d); } N[0].p.copy(_a); const dmp = Math.pow(.05, h), k = h * h;
    for (let i = 1; i < N.length; i++) { const s = N[i], f = Math.sin(t * (9 + sp * .5) + i * .85) * (1.2 + sp * 1.25), g = Math.sin(t * 1.7 + i * .35) * 1.4, vx = (s.p.x - s.q.x) * dmp, vy = (s.p.y - s.q.y) * dmp, vz = (s.p.z - s.q.z) * dmp; s.q.copy(s.p); const rx = -back.z, rz = back.x;
      s.p.x += vx + (-S.vx * 5.4 + wx * 3 + rx * (f * 2.1 + g + this.spread * (4 + sp * 1.2))) * k; s.p.y += vy + (-10.5 - S.vy * 3.4 + sp * .72 + f * .5) * k; s.p.z += vz + (-S.vz * 5.4 + wz * 3 + rz * (f * 2.1 + g + this.spread * (4 + sp * 1.2))) * k; }
    /* лента обтекает спину: точки выталкиваются из капсулы корпуса */
    R.J.chest.getWorldPosition(_c); R.J.hips.getWorldPosition(_b);
    for (let it = 0; it < 5; it++) { for (let i = 1; i < N.length; i++) { _d.subVectors(N[i].p, N[i - 1].p); const l = _d.length() || 1e-4, e = (l - this.seg) / l; if (i > 1) { N[i - 1].p.addScaledVector(_d, e * .5); N[i].p.addScaledVector(_d, -e * .5); } else N[i].p.addScaledVector(_d, -e); }
      const ax = _b.x, ay = _b.y, az = _b.z, bx = _c.x - ax, by = _c.y - ay, bz = _c.z - az, L2 = bx * bx + by * by + bz * bz; for (let i = 1; i < N.length; i++) { const p = N[i].p, u = clamp(((p.x - ax) * bx + (p.y - ay) * by + (p.z - az) * bz) / L2, -.2, 1.25), qx = p.x - ax - bx * u, qy = p.y - ay - by * u, qz = p.z - az - bz * u, r = Math.hypot(qx, qy, qz), rr = R.bodyR; if (r < rr && r > 1e-4) { const e = rr / r - 1; p.x += qx * e; p.y += qy * e; p.z += qz * e; } } }
    this.draw(R);
  }
  draw(R) {
    const N = this.p, n = N.length, A = this.m.geometry.attributes.position, B = this.m.geometry.attributes.normal, rx = _b.set(1, 0, 0).applyQuaternion(R.J.chest.getWorldQuaternion(_q)).clone();
    for (let i = 0; i < n; i++) { const p = N[i].p, a = N[Math.max(0, i - 1)].p, b = N[Math.min(n - 1, i + 1)].p, t = i / (n - 1); _d.subVectors(b, a).normalize(); _c.copy(rx).addScaledVector(_d, -rx.dot(_d)).normalize(); const tw = Math.sin(R.idle * 2.1 + i * .5 + this.ph) * .35 * t; _a.crossVectors(_c, _d); _c.addScaledVector(_a, tw).normalize(); _a.crossVectors(_c, _d).normalize(); const w = lerp(this.w0, this.w1, t), bow = w * .28 * Math.sin(i * .9 + R.idle * 5); for (let k = 0; k < 3; k++) { const s = k - 1, j = i * 3 + k; A.setXYZ(j, p.x + _c.x * w * s + (k === 1 ? _a.x * bow : 0), p.y + _c.y * w * s + (k === 1 ? _a.y * bow : 0), p.z + _c.z * w * s + (k === 1 ? _a.z * bow : 0)); B.setXYZ(j, _a.x + _c.x * s * .4, _a.y + _c.y * s * .4, _a.z + _c.z * s * .4); } }
    A.needsUpdate = B.needsUpdate = true;
  }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); }
}
const _z = R => _zz.set(0, 0, 1).applyQuaternion(R.J.root.quaternion), _zz = V3(0, 0, 0);
const _a = V3(0, 0, 0), _b = V3(0, 0, 0), _c = V3(0, 0, 0), _d = V3(0, 0, 0);

/* Фабрика. Один экземпляр — один скелет; материалы общие, геометрия своя и освобождается целиком */
const RUNNERS = new Set();
const gearKey = (id, g) => [id, g.scarf || '', g.shoes || '', g.pack || '', g.fx || ''].join('|');
function createCharacterModel(R) { // сшить модель по R.char и R.gear на готовом скелете
  const C = CHARS[R.char], t = new Tailor(), L = limbs(C.c); C.build(t, L, C.c);
  PART.shoes(t, R.gear.shoes ? SHOES[R.gear.shoes] : C.shoes);
  if (R.gear.pack) { straps(t, L, R.gear.pack === 'kurier' ? 0x3b2c18 : 0x15181d, 0x9aa1a9); PACKS[R.gear.pack](t, L); } else { if (C.pack === 'scout') straps(t, L, 0x20262f, 0x8c949c); if (C.pack === 'core') straps(t, L, 0x0e0f12, 0xffc91f); PACKS[C.pack](t, L); }
  R.meshes = t.finish(R.skel, R.grp); for (const m of R.meshes) m.layers.set(1);
  const sc = R.gear.scarf || C.scarf, k = C.neckR; R.strips = [];
  if (sc) {
    const mat = clothMat(sc); /* обмотка вокруг шеи: два витка */
    for (const [r, h, y, tl] of [[.090, .030, .012, .10], [.082, .026, .046, -.12]]) { const g = new THREE.TorusGeometry(1, .3, 10, 30), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i), z = p.getZ(i), a = Math.atan2(Y, x), l = Math.hypot(x, Y), w = 1 + .10 * Math.sin(a * 7 + r * 60) * (l > 1 ? 1 : .2); p.setXYZ(i, x / l * (1 + (l - 1) * w) * r * k, z / .3 * h * (1 + .15 * Math.sin(a * 5)), Y / l * (1 + (l - 1) * w) * r * k * 1.04); u.setXY(i, u.getY(i), .9 - .14 * u.getX(i)); } g.computeVertexNormals(); const I_ = g.index.array; for (let i = 0; i < I_.length; i += 3) { const q = I_[i]; I_[i] = I_[i + 1]; I_[i + 1] = q; } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(0, y, .004); m.rotation.set(tl, 0, .05); m.castShadow = true; m.receiveShadow = true; m.layers.set(1); R.J.neck.add(m); R.extra.push(m); }
    R.strips.push(new Strip({ mat, n: 14, seg: .074, w0: .042, w1: .066, at: [-.05 * k, .03, .085 * k], spread: -.5 }), new Strip({ mat, n: 9, seg: .072, w0: .040, w1: .060, at: [.035 * k, .035, .088 * k], spread: .7 }));
  }
  if (C.ribbons) for (const s of [-1, 1]) R.strips.push(new Strip({ mat: clothMat('ribbon'), n: 14, seg: .07, w0: .015, w1: .021, joint: 'chest', at: [s * .05, .262, .112], spread: s * 1.1 }));
  for (const s of R.strips) { s.m.layers.set(1); R.world.add(s.m); }
  R.bodyR = R.gear.pack || C.pack === 'scout' || C.pack === 'core' ? .225 : .165; R.key = gearKey(R.char, R.gear); R.fx = R.gear.fx || null;
}
function clearModel(R) { for (const m of R.meshes) { m.removeFromParent(); m.geometry.dispose(); } for (const m of R.extra) { m.removeFromParent(); m.geometry.dispose(); } for (const s of R.strips) s.dispose(); R.meshes = []; R.extra = []; R.strips = []; }
function createRunner(char, gear, world = scene) {
  const J = {}, bones = BONES.map(([n, p, x, y, z]) => { const b = J[n] = new THREE.Bone(); b.name = n; b.position.set(x, y, z); if (p) J[p].add(b); return b; }), grp = new THREE.Group();
  grp.add(J.root); grp.updateMatrixWorld(true); const R = { char, gear: { ...gear }, world, grp, J, bones, skel: new THREE.Skeleton(bones), meshes: [], extra: [], strips: [], cur: {}, ph: 0, idle: Math.random() * 3, side: 1, acc: 0, turn: 0, lsp: 0, look: 0, sp: { px: 0, vx: 0, pz: 0, vz: 0, hx: 0, hv: 0, sx: 0, sv: 0 }, pv: V3(0, 0, 0), bodyR: .18, fk: {}, shown: true };
  for (const k of POSE) R.cur[k] = 0; J.lsh.rotation.order = J.rsh.rotation.order = 'ZYX'; J.root.rotation.order = J.hips.rotation.order = 'YXZ';
  world.add(grp); createCharacterModel(R); RUNNERS.add(R); return R;
}
/* Смена персонажа или снаряжения: старая геометрия освобождается, скелет и поза остаются */
function applyEquipment(R, char, gear) { if (gearKey(char, gear) === R.key) return false; clearModel(R); R.char = char; R.gear = { ...gear }; createCharacterModel(R); R.grp.updateMatrixWorld(true); for (const s of R.strips) s.reset(R); return true; }
function showRunner(R, on) { if (R.shown === on) return; R.shown = on; R.grp.visible = on; for (const s of R.strips) s.m.visible = on; }
function disposeCharacter(R) { clearModel(R); R.grp.removeFromParent(); R.skel.dispose(); RUNNERS.delete(R); }
