
/* ---------- 10. Портной: модель бегуна из процедурной выкройки на скелете ----------
   Каждая часть тела описана профилем (радиусы по высоте) и весами суставов. По одному профилю
   шьются и ткань, и нашивки, и светящиеся полосы, поэтому детали точно повторяют форму тела. */
function rbox(w, h, d, r, s = 3) { // коробка со скруглёнными рёбрами и гладкими нормалями
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, n = g.attributes.normal, a = V3(Math.max(w / 2 - r, 0), Math.max(h / 2 - r, 0), Math.max(d / 2 - r, 0));
  for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const c = V3(clamp(_v.x, -a.x, a.x), clamp(_v.y, -a.y, a.y), clamp(_v.z, -a.z, a.z)); _v.sub(c); if (_v.lengthSq() < 1e-9) _v.fromBufferAttribute(n, i); _v.normalize(); n.setXYZ(i, _v.x, _v.y, _v.z); c.addScaledVector(_v, r); p.setXYZ(i, c.x, c.y, c.z); }
  return g;
}
const L_TH = .445, L_SH = .43, L_FT = .085, L_UA = .285, L_FA = .255, HIP0 = .96;   // длины сегментов и высота таза в выкройке
const BONES = [['root', null, 0, 0, 0], ['lean', 'root', 0, 0, 0], ['tum', 'lean', 0, HIP0, 0], ['hips', 'tum', 0, 0, 0], ['spine', 'hips', 0, .09, 0], ['chest', 'spine', 0, .19, 0], ['neck', 'chest', 0, .29, 0], ['head', 'neck', 0, .075, 0], ['pack', 'chest', 0, .22, .1], ['hood', 'neck', 0, -.03, .07]];
for (const [s, k] of [['l', -1], ['r', 1]]) BONES.push([s + 'sh', 'chest', k * .185, .225, 0], [s + 'el', s + 'sh', 0, -L_UA, 0], [s + 'ha', s + 'el', 0, -L_FA, 0], [s + 'th', 'hips', k * .095, -.02, 0], [s + 'kn', s + 'th', 0, -L_TH, 0], [s + 'an', s + 'kn', 0, -L_SH, 0], [s + 'to', s + 'an', 0, -.055, -.115], [s + 'st', 'pack', k * .085, -.27, .03]);
const BONE_I = Object.fromEntries(BONES.map((b, i) => [b[0], i])), BONE_W = {}; for (const [n, p, x, y, z] of BONES) { const q = p ? BONE_W[p] : [0, 0, 0]; BONE_W[n] = [q[0] + x, q[1] + y, q[2] + z]; }

/* Материалы общие для всех моделей: одна программа на вид ткани. Мягкий контровой свет отделяет
   силуэт от фона, а нулевая альфа отмечает бегуна: размытие движения его не трогает */
const RU = { rim: { value: new THREE.Color(1.0, .74, .50) }, k: { value: .55 }, wind: { value: 0 }, time: WXU.time };
function runnerMat(name, o, kind = '') {
  const m = M[name] = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.name = name; META[name] = 1; m.customProgramCacheKey = () => 'rn' + kind + (o.normalMap ? 'n' : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRim: RU.rim, uRimK: RU.k, uWind: RU.wind, uTime: RU.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF; uniform float uWind, uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += objectNormal*aF*uWind*(sin(uTime*31.0+position.y*46.0+position.x*22.0)+0.6*sin(uTime*47.0-position.y*71.0+position.z*30.0));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimK;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (kind === 'glow' ? 'totalEmissiveRadiance *= vColor.rgb;' : kind === 'refl' ? 'totalEmissiveRadiance += vColor.rgb*pow(saturate(dot(normal,normalize(vViewPosition))),3.0)*0.42;' : ''))
      .replace('#include <opaque_fragment>', 'float kR = 1.0-saturate(dot(nonPerturbedNormal,normalize(vViewPosition))); outgoingLight += uRim*uRimK*(kR*kR*kR)*(0.35+0.65*saturate(0.5+0.6*(vec4(nonPerturbedNormal,0.0)*viewMatrix).y))*(0.25+0.75*diffuseColor.rgb);\n#include <opaque_fragment>\ngl_FragColor.a = 0.0;');
  };
  return m;
}
function buildRunnerMats() {
  const n = 128, W = cv(n, n), g = W.getContext('2d'), d = g.createImageData(n, n), R = mulberry(5); // нормали переплетения нитей
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4, u = x / 4 * PI, v = y / 4 * PI, over_ = ((x >> 2) + (y >> 2)) & 1, nx = over_ ? Math.cos(u) * .5 : 0, ny = over_ ? 0 : Math.cos(v) * .5; d.data[k] = 128 + nx * 110 + (R() - .5) * 26; d.data[k + 1] = 128 + ny * 110 + (R() - .5) * 26; d.data[k + 2] = 232; d.data[k + 3] = 255; }
  g.putImageData(d, 0, 0); const weave = toTex(W); weave.repeat.set(12, 12);
  const C = cv(64, 64), c = C.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = ((x + y) >> 1) & 1, q = c.createLinearGradient(x * 8, y * 8, x * 8 + (a ? 8 : 0), y * 8 + (a ? 0 : 8)); q.addColorStop(0, a ? '#8b8f96' : '#50545b'); q.addColorStop(.5, a ? '#d6dae0' : '#7c8087'); q.addColorStop(1, a ? '#80848b' : '#4a4e55'); c.fillStyle = q; c.fillRect(x * 8, y * 8, 8, 8); }
  const carb = toTex(C, { srgb: true }); carb.repeat.set(9, 9);
  runnerMat('r_cloth', { roughness: .80, metalness: 0, normalMap: weave, normalScale: new THREE.Vector2(.36, .36), envMapIntensity: .8 });
  runnerMat('r_tech', { roughness: .46, metalness: .04, normalMap: weave, normalScale: new THREE.Vector2(.22, .22) });
  runnerMat('r_gear', { roughness: .36, metalness: .12 }); runnerMat('r_rub', { roughness: .86, metalness: 0 }); runnerMat('r_skin', { roughness: .56, metalness: 0 });
  runnerMat('r_vis', { roughness: .06, metalness: 1, envMapIntensity: 1.55 }); runnerMat('r_carb', { roughness: .24, metalness: .5, map: carb });
  runnerMat('r_glow', { roughness: .4, color: 0x222222, emissive: 0xffffff, emissiveIntensity: 2.6 }, 'glow'); runnerMat('r_refl', { roughness: .3, metalness: .55 }, 'refl');
}

/* Профиль части тела: опорные кольца [y, rx, rz, cx, cz, степень суперэллипса] с плавной интерполяцией */
function prof(keys) {
  keys = keys.slice().sort((a, b) => a[0] - b[0]);
  return y => { let i = 0; while (i < keys.length - 2 && y > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = sat((y - a[0]) / h), p = keys[i - 1] || a, q = keys[i + 2] || b, o = [];
    for (let k = 1; k < 6; k++) { const va = a[k] ?? (k === 5 ? 2 : 0), vb = b[k] ?? (k === 5 ? 2 : 0), vp = p[k] ?? va, vq = q[k] ?? vb, m0 = i ? (vb - vp) / (b[0] - p[0]) * h : vb - va, m1 = keys[i + 2] ? (vq - va) / (q[0] - a[0]) * h : vb - va, t2 = t * t, t3 = t2 * t; o.push((2 * t3 - 3 * t2 + 1) * va + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * vb + (t3 - t2) * m1); } return o; };
}
const wrap01 = a => a - Math.floor(a);
class Tailor {
  constructor() { this.b = new Map(); this.e = new THREE.Euler(); }
  buf(m) { let b = this.b.get(m); if (!b) this.b.set(m, b = { p: [], n: [], u: [], c: [], si: [], sw: [], f: [], i: [] }); return b; }
  wt(b, w) { const s = [0, 0, 0, 0], q = [0, 0, 0, 0]; let t = 0; w.slice(0, 4).forEach(([j, k], i) => { s[i] = BONE_I[j]; q[i] = k; t += k; }); b.si.push(...s); b.sw.push(q[0] / t, q[1] / t, q[2] / t, q[3] / t); }
  /* жёсткая деталь: координаты в системе сустава */
  put(j, mat, g, x, y, z, col, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const b = this.buf(mat), o = BONE_W[j], m = new THREE.Matrix4().compose(V3(x + o[0], y + o[1], z + o[2]), new THREE.Quaternion().setFromEuler(this.e.set(rx, ry, rz)), V3(sx, sy, sz)), nm = new THREE.Matrix3().getNormalMatrix(m), P0 = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, s = b.p.length / 3, c = hex(col), w = [[j, 1]];
    for (let i = 0; i < P0.count; i++) { _v.fromBufferAttribute(P0, i).applyMatrix4(m); b.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(_v.x, _v.y, _v.z); b.u.push(UV ? UV.getX(i) * .5 : 0, UV ? UV.getY(i) * .4 : 0); b.c.push(c[0], c[1], c[2]); b.f.push(0); this.wt(b, w); }
    if (g.index) for (let i = 0; i < g.index.count; i += 3) { const f = sx * sy * sz < 0; b.i.push(s + g.index.getX(i), s + g.index.getX(i + (f ? 2 : 1)), s + g.index.getX(i + (f ? 1 : 2))); } else for (let i = 0; i < P0.count; i++) b.i.push(s + i);
  }
  /* полотно по профилю от y0 до y1. a0..a1 — дуга в долях круга (0 — вправо, .25 — назад, .5 — влево, .75 — вперёд) */
  skin(mat, L, y0, y1, o = {}) {
    if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
    const b = this.buf(mat), full = o.a0 === undefined, a0 = full ? 0 : o.a0, a1 = full ? 1 : o.a1, S = Math.max(2, Math.round((o.seg || L.seg || 24) * (a1 - a0) + (full ? 0 : 1))), N = o.n || Math.max(2, Math.ceil((y1 - y0) / .026)), off = o.off || 0, th = o.th ?? (full && !o.edge ? 0 : .007), s0 = b.p.length / 3, G = [], Y = [], U_ = [], OF = [];
    for (let i = 0; i <= N; i++) { Y.push(lerp(y0, y1, i / N)); OF.push(off); } if (th) { Y.unshift(y0); OF.unshift(off - th); Y.push(y1); OF.push(off - th); }
    for (let i = 0; i <= S; i++) U_.push([lerp(a0, a1, i / S), 0]); if (th && !full) { U_.unshift([a0, th]); U_.push([a1, th]); }
    const pt = (y, u, of) => { const [rx, rz, cx, cz, e] = L.s(y), A = wrap01(u) * TAU, c = Math.cos(A), s = Math.sin(A), q = 2 / e, f = L.f ? L.f(u, y) : 0; const X = Math.sign(c) * Math.pow(Math.abs(c), q), Z = Math.sign(s) * Math.pow(Math.abs(s), q); return [cx + (rx + of + f) * X, y, cz + (rz + of + f) * Z]; };
    Y.forEach((y, i) => { G.push(U_.map(([u, k]) => pt(y, u, OF[i] - k))); });
    const W_ = U_.length, H = Y.length, col = typeof o.col === 'function' ? null : hex(o.col), sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    for (let i = 0; i < H; i++) for (let j = 0; j < W_; j++) {
      const p = G[i][j], l = full ? G[i][j ? j - 1 : W_ - 2] : G[i][Math.max(0, j - 1)], r = full ? G[i][j < W_ - 1 ? j + 1 : 1] : G[i][Math.min(W_ - 1, j + 1)], d = G[Math.max(0, i - 1)][j], u = G[Math.min(H - 1, i + 1)][j], A = sub(u, d), B = sub(r, l); let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const q = Math.hypot(...n) || 1;
      b.p.push(...p); b.n.push(n[0] / q, n[1] / q, n[2] / q); b.u.push(U_[j][0] * .9, Y[i] * 1.1); const c = col || hex(o.col(U_[j][0], Y[i])); b.c.push(c[0], c[1], c[2]); b.f.push(o.flut ? o.flut(Y[i], U_[j][0]) : 0); this.wt(b, L.w(Y[i]));
      if (i < H - 1 && j < W_ - 1) { const a = s0 + i * W_ + j; b.i.push(a, a + W_, a + 1, a + 1, a + W_, a + W_ + 1); }
    }
    for (const [on, i, dn] of [[o.capB, 0, 1], [o.capT, H - 1, 0]]) if (on) { const s = b.p.length / 3, c = L.s(Y[i]), k = hex(typeof o.col === 'function' ? o.col(0, Y[i]) : o.col); b.p.push(c[2], Y[i], c[3]); b.n.push(0, dn ? -1 : 1, 0); b.u.push(0, 0); b.c.push(...k); b.f.push(0); this.wt(b, L.w(Y[i])); for (let j = 0; j < W_; j++) { b.p.push(...G[i][j]); b.n.push(0, dn ? -1 : 1, 0); b.u.push(j / W_, 0); b.c.push(...k); b.f.push(0); this.wt(b, L.w(Y[i])); if (j < W_ - 1) dn ? b.i.push(s, s + 1 + j, s + 2 + j) : b.i.push(s, s + 2 + j, s + 1 + j); } }
  }
  /* обувь и прочее вытянутое вдоль z: кольца [z, rx, верх y, низ y] у сустава j; t — вес носка */
  last(mat, j, rings, col, o = {}) {
    const b = this.buf(mat), P0 = BONE_W[j], s0 = b.p.length / 3, S = o.seg || 18, c = hex(col), R_ = rings.slice().sort((a, q) => q[0] - a[0]), G = R_.map(([z, rx, yt, yb, cx = 0]) => Array.from({ length: S + 1 }, (_, i) => { const A = i / S * TAU, ca = Math.cos(A), sa = Math.sin(A), e = .62; return [P0[0] + cx + rx * Math.sign(ca) * Math.pow(Math.abs(ca), sa < 0 ? .45 : e), P0[1] + (sa > 0 ? lerp((yt + yb) / 2, yt, Math.pow(sa, e)) : lerp((yt + yb) / 2, yb, Math.pow(-sa, .4))), P0[2] + z]; }));
    G.forEach((g, i) => g.forEach((p, k) => { const l = g[k ? k - 1 : S - 1], r = g[k < S ? k + 1 : 1], d = G[Math.max(0, i - 1)][k], u = G[Math.min(G.length - 1, i + 1)][k], A = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], B = [r[0] - l[0], r[1] - l[1], r[2] - l[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], q = Math.hypot(...n); if (q < 1e-9) { n = [0, 0, i ? -1 : 1]; q = 1; }
      b.p.push(...p); b.n.push(n[0] / q, n[1] / q, n[2] / q); b.u.push(k / S * .5, R_[i][0] * 2); b.c.push(...c); b.f.push(0); const t = o.toe === false ? 0 : sstep(-.075, -.135, R_[i][0]); this.wt(b, t > 0 ? [[j, 1 - t], [j[0] + 'to', t]] : [[j, 1]]);
      if (i < G.length - 1 && k < S) { const a = s0 + i * (S + 1) + k, w = S + 1; b.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }));
  }
  /* лямка или шнур по поверхности: осевая линия в координатах (доля круга, высота) */
  band(mat, L, pts, w, off, col, th = .006) {
    const b = this.buf(mat), s0 = b.p.length / 3, c = hex(col), P_ = [], n = Math.max(2, (pts.length - 1) * 7); for (let i = 0; i <= n; i++) { const t = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k; P_.push([lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)]); }
    const at = (u, y, o) => { const [rx, rz, cx, cz, e] = L.s(y), A = wrap01(u) * TAU, ca = Math.cos(A), sa = Math.sin(A), q = 2 / e; return V3(cx + (rx + o) * Math.sign(ca) * Math.pow(Math.abs(ca), q), y, cz + (rz + o) * Math.sign(sa) * Math.pow(Math.abs(sa), q)); };
    P_.forEach((p, i) => { const a = P_[Math.max(0, i - 1)], z = P_[Math.min(n, i + 1)], A = at(a[0], a[1], off), Z = at(z[0], z[1], off), M0 = at(p[0], p[1], off), c0 = V3(L.s(p[1])[2], p[1], L.s(p[1])[3]), N = M0.clone().sub(c0).setY(0).normalize(), T = Z.sub(A).normalize(), B = N.clone().cross(T).normalize();
      for (const [k, h] of [[-1, -th], [-1, 0], [1, 0], [1, -th]]) { b.p.push(M0.x + B.x * k * w / 2 + N.x * h, M0.y + B.y * k * w / 2, M0.z + B.z * k * w / 2 + N.z * h); const e = h ? .9 : .35; _v.copy(N).addScaledVector(B, k * e).normalize(); b.n.push(_v.x, _v.y, _v.z); b.u.push(k * .05, i / n); b.c.push(...c); b.f.push(0); this.wt(b, L.w(p[1])); }
      if (i < n) for (let k = 0; k < 3; k++) { const q = s0 + i * 4 + k; b.i.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } });
  }
  finish(skeleton, parent) {
    const out = [];
    for (const [mat, b] of this.b) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(b.f, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(b.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(b.sw, 4)); g.setIndex(b.i);
      const m = new THREE.SkinnedMesh(g, M[mat]); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.bind(skeleton, new THREE.Matrix4()); parent.add(m); out.push(m);
    }
    this.b.clear(); return out;
  }
}
const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s, 1), caps = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), tor = (R, r, a = TAU, s = 24) => new THREE.TorusGeometry(R, r, 8, s, a);

/* ---------- Выкройка: части тела общие, посадка и детали у каждого персонажа свои ---------- */
const mixW = (a, b, t) => t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]];
const wTorso = y => y < 1.12 ? mixW('hips', 'spine', sstep(.98, 1.10, y)) : mixW('spine', 'chest', sstep(1.17, 1.32, y));
const wArm = s => y => y > 1.30 ? mixW('chest', s + 'sh', .25 + .75 * sstep(1.56, 1.44, y)) : y > 1.10 ? mixW(s + 'sh', s + 'el', sstep(1.245, 1.115, y)) : mixW(s + 'el', s + 'ha', sstep(.96, .90, y) * .8);
const wLeg = s => y => y > .72 ? mixW('hips', s + 'th', .15 + .85 * sstep(1.0, .86, y)) : y > .3 ? mixW(s + 'th', s + 'kn', sstep(.575, .415, y)) : mixW(s + 'kn', s + 'an', sstep(.15, .06, y) * .75);
const wNeck = y => y < 1.56 ? mixW('chest', 'neck', sstep(1.47, 1.55, y)) : mixW('neck', 'head', sstep(1.57, 1.66, y));
/* складки: собираются у сгибов и разглаживаются на натянутых местах */
const folds = (amp, seed, at) => (u, y) => { let k = .16; for (const [c, w, g] of at) k += g * Math.exp(-Math.pow((y - c) / w, 2)); const a = u * TAU; return amp * k * (Math.sin(y * 118 + Math.sin(a * 2 + seed) * 2.1 + seed) * .62 + Math.sin(y * 71 - a * 3 + seed * 1.7) * .5 + Math.sin(a * 5 + y * 40) * .2); };
function limbs(c) {
  const w = c.w || 1, sl = c.sleeve || 1, pl = c.pant || 1, tp = c.taper || 1, L = {};
  L.torso = { seg: 30, w: wTorso, s: prof([[.90, .150 * w, .112, 0, .004, 2.2], [.98, .152 * w, .113, 0, .002, 2.25], [1.07, .146 * w, .108, 0, -.002, 2.2], [1.16, .150 * w, .112, 0, -.004, 2.25], [1.28, .172 * w, .128, 0, -.002, 2.35], [1.38, .186 * w, .130, 0, .002, 2.4], [1.455, .178 * w, .112, 0, .006, 2.25], [1.505, .118 * w, .086, 0, .01, 2.05], [1.545, .078, .072, 0, .012, 2], [1.60, .073, .074, 0, .008, 2]]), f: folds(.0052 * (c.fold ?? 1), 1.3, [[1.05, .06, .9], [1.20, .05, .5], [1.42, .05, .25]]) };
  L.pelvis = { seg: 26, w: wTorso, s: prof([[.82, .035, .055, 0, .004, 2], [.86, .070, .084, 0, .004, 2.1], [.92, .128, .104, 0, .004, 2.2], [1.0, .138, .102, 0, 0, 2.15], [1.08, .13, .096, 0, 0, 2.1]]) };
  for (const [s, k] of [['l', -1], ['r', 1]]) {
    const x = k * .185; L[s + 'arm'] = { seg: 18, w: wArm(s), s: prof([[1.545, .03, .035, k * .128, .004], [1.515, .062 * sl, .062 * sl, k * .163, .002], [1.465, .074 * sl, .074 * sl, k * .186, 0, 2.1], [1.40, .068 * sl, .072 * sl, x + k * .004, 0], [1.30, .060 * sl, .064 * sl, x + k * .002, 0], [1.18, .052 * sl, .055 * sl, x, 0], [1.12, .051 * sl, .054 * sl, x, 0], [1.03, .044 * sl, .046 * sl, x, 0], [.945, .036, .037, x, 0], [.90, .034, .036, x, 0]]), f: folds(.0048 * (c.fold ?? 1), 3 + k, [[1.18, .055, 1.1], [1.42, .04, .4], [.98, .05, .7]]) };
    const h = k * .095; L[s + 'leg'] = { seg: 20, w: wLeg(s), s: prof([[.985, .062, .088, k * .088, .004], [.93, .090 * pl, .102 * pl, h, .004, 2.1], [.82, .086 * pl, .096 * pl, h, 0, 2.1], [.66, .073 * pl, .080 * pl, h, -.002], [.52, .062 * pl, .068 * pl, h, -.004], [.46, .060 * pl, .066 * pl, h, 0], [.36, .058 * pl * tp, .067 * pl * tp, h, .012], [.24, .048 * pl * tp, .054 * pl * tp, h, .008], [.13, .042 * tp, .046 * tp, h, .002], [.085, .043, .047, h, 0]]), f: folds(.0055 * (c.fold ?? 1), 7 + k, [[.495, .06, 1.2], [.90, .05, .5], [.17, .06, 1.1]]) };
  }
  L.neck = { seg: 20, w: wNeck, s: prof([[1.47, .072, .070, 0, .012], [1.52, .056, .058, 0, .008], [1.58, .051, .054, 0, .004], [1.64, .050, .054, 0, 0]]) };
  return L;
}
/* голова: сфера с выраженной челюстью, скулами и затылком */
function headGeo(r = .1) { const g = new THREE.SphereGeometry(r, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r; const lo = sat(-y), fr = sat(-z); x *= .86 - lo * .20 - fr * lo * .10; z = z * (1.02 - lo * .10) - lo * .13 * sat(1 - Math.abs(x) * 1.2) * (z < 0 ? 1 : .2); y *= 1.17; p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= 20; i++) { const a = i * 29, b = a + 28; _v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, _v.x, _v.y, _v.z); n.setXYZ(b, _v.x, _v.y, _v.z); } return g; }
/* сегмент сферы: щиток, визор, капюшон. az — ширина, t0..t1 — от макушки вниз */
const shell = (r, az, t0, t1, s = 26) => new THREE.SphereGeometry(r, s, 14, PI * 1.5 - az, az * 2, t0, t1 - t0);

const PART = {
  /* кисти: ладонь, пальцы в свободном кулаке, большой палец; open — перчатки без пальцев */
  hands(t, c) {
    for (const [s, k] of [['l', -1], ['r', 1]]) {
      const j = s + 'ha', gl = c.glove, fi = c.openGlove ? c.skin : c.finger ?? gl, fm = c.openGlove ? 'r_skin' : 'r_gear';
      t.put(j, 'r_gear', rbox(.036, .078, .072, .016, 4), 0, -.044, -.002, gl); t.put(j, 'r_cloth', cyl(.036, .035, .044, 18), 0, .006, 0, c.cuff ?? gl);
      for (let i = 0; i < 4; i++) { const z = -.028 + i * .019, l = [.026, .031, .029, .022][i]; t.put(j, c.openGlove ? 'r_gear' : fm, caps(.0098, l * .5), 0, -.092, z, gl, 0, 0, k * .18); t.put(j, fm, caps(.0092, l * .7), -k * .010, -.114, z, fi, 0, 0, k * -.55); t.put(j, fm, caps(.0084, l * .5), -k * .027, -.112, z, fi, 0, 0, k * -1.9); }
      t.put(j, fm, caps(.0108, .03), -k * .017, -.052, -.040, fi, -.75, 0, k * .25); t.put(j, fm, caps(.0096, .02), -k * .026, -.076, -.052, fi, -.35, 0, k * .5);
      if (c.knuckle) for (let i = 0; i < 4; i++) t.put(j, 'r_carb', rbox(.012, .018, .014, .005), k * .017, -.078, -.028 + i * .019, c.knuckle);
      if (c.handGlow) t.put(j, 'r_glow', rbox(.004, .044, .008, .002), k * .0195, -.04, 0, c.handGlow);
    }
  },
  /* кроссовки: ботинок, подошва с протектором, шнуровка; вид задаёт экипировка */
  shoes(t, q) {
    for (const s of ['l', 'r']) {
      const j = s + 'an', k = s === 'l' ? -1 : 1, T = q.hi ? .055 : .018;
      t.last(q.mat || 'r_cloth', j, [[.072, .012, -.012, -.05], [.068, .030, .010 + T * .4, -.056], [.045, .042, .040 + T * .5, -.058], [.0, .045, .046 + T * .5, -.058], [-.045, .043, .020, -.058], [-.09, .046, -.006, -.058], [-.135, .045, -.018, -.058], [-.175, .034, -.030, -.057], [-.196, .012, -.042, -.055]], q.body);
      t.last(q.toeMat || 'r_rub', j, [[-.128, .0475, -.022, -.0585], [-.16, .0415, -.026, -.0585], [-.184, .028, -.034, -.058], [-.2, .010, -.045, -.056]], q.toe);
      t.last('r_rub', j, [[.082, .014, -.054, -.078], [.076, .036, -.044, -.083], [.04, .047, -.047, -.085], [-.02, .046, -.051, -.085], [-.08, .050, -.052, -.085], [-.14, .049, -.050, -.084], [-.18, .037, -.046, -.079], [-.204, .012, -.046, -.070]], q.sole);
      if (q.tread) for (const z of [.05, .02, -.05, -.08, -.11]) t.put(j, 'r_rub', rbox(.098, .012, .014, .004), 0, -.081, z, q.tread);
      if (q.glow) { t.last('r_glow', j, [[.0845, .014, -.060, -.070], [.078, .038, -.060, -.071], [.04, .0488, -.060, -.071], [-.02, .0478, -.061, -.071], [-.08, .0518, -.061, -.071], [-.14, .0508, -.060, -.070], [-.182, .0385, -.057, -.067], [-.2065, .012, -.055, -.063]], q.glow); }
      t.put(j, 'r_rub', rbox(.052, .052, .022, .010), 0, -.002, .064, q.heel ?? q.toe, .12); t.put(j, 'r_cloth', rbox(.034, .058, .010, .004), 0, .012, -.043, q.tongue ?? q.body, .62);
      for (let i = 0; i < 4; i++) t.put(j, 'r_cloth', rbox(.052 - i * .003, .007, .009, .003), 0, .020 - i * .0125, -.046 - i * .021, q.lace, .5);
      for (const e of [-1, 1]) { if (q.stripe) for (let i = 0; i < (q.nstripe || 2); i++) t.put(j, q.stripeMat || 'r_refl', rbox(.006, .044, .010, .002), e * .0445, -.030, -.016 - i * .026, q.stripe, .55); if (q.fin) t.put(j, 'r_gear', rbox(.008, .030, .052, .004), e * .044, -.012, .046, q.fin, -.35); }
      t.put(j, q.cuffMat || 'r_cloth', cyl(.047, .045, .03, 18), 0, .038 + T * .55, .006, q.cuff);
      if (q.hi) t.put(j, 'r_gear', rbox(.094, .014, .016, .005), 0, .052, -.028, q.strap ?? q.toe, .2); void k;
    }
  }
};
