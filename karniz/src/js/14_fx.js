
/* ---------- 14. Эффекты: частицы, шлейфы, тень под ногами, чекпоинты, живой город ---------- */
/* Частицы: пыль, искры, капли, водяная пыль, пар. Один буфер, один вызов отрисовки */
class Particles {
  constructor(n, world, layer = 2) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, l: 0, L: 1, s: 1, g: 0, k: 0, r: 1, gr: 1, b: 1, a: 0, gw: 0, drag: 0, fl: -999 }));
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.dat = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (const b of [this.pos, this.col, this.dat]) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('aC', this.col); g.setAttribute('aD', this.dat);
    this.mesh = new THREE.Points(g, Particles.mat()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.layers.set(layer); world.add(this.mesh); this.live = 1;
  }
  static mat() {
    return Particles.m || (Particles.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec4 aC; attribute vec2 aD; varying vec4 vC; varying float vK; uniform float uH; void main(){ vC=aC; vK=aD.y; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aD.x*uH*projectionMatrix[1][1]*0.5/max(-mv.z,0.3),1.0,240.0); }',
      fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float a;
        if(vK<0.5){ a=vC.a*pow(1.0-r,1.6); gl_FragColor=vec4(vC.rgb*a,a); }
        else if(vK<1.5){ a=pow(1.0-r,2.0)*vC.a; gl_FragColor=vec4(vC.rgb*a,0.0); }
        else { a=vC.a*smoothstep(1.0,0.55,r); float h=smoothstep(0.35,0.0,length(q-vec2(-0.3,-0.35))); gl_FragColor=vec4((vC.rgb+h*1.6)*a,a*0.75); } }`
    }));
  }
  puff(o) { const q = this.p[this.i = (this.i + 1) % this.n]; q.drag = 0; q.gw = 0; q.g = 0; q.fl = -999; Object.assign(q, o); q.l = q.L; this.live = 1; }
  tick(dt) {
    if (!this.live) return; const A = this.pos.array, C = this.col.array, D = this.dat.array; let alive = 0;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; if (q.l > 0) { alive++; q.l -= dt; q.vy -= q.g * dt; if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.fl) { q.y = q.fl; q.vy *= -.3; q.vx *= .5; q.vz *= .5; } q.s += q.gw * dt * .5; }
      const on = q.l > 0, f = on ? q.l / q.L : 0; A[i * 3] = q.x; A[i * 3 + 1] = on ? q.y : -99; A[i * 3 + 2] = q.z; C[i * 4] = q.r; C[i * 4 + 1] = q.gr; C[i * 4 + 2] = q.b; C[i * 4 + 3] = q.a * (q.k ? Math.min(1, f * 2) : f * Math.min(1, (1 - f) * 6 + .25)); D[i * 2] = on ? q.s * 2 : 0; D[i * 2 + 1] = q.k;
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.dat.needsUpdate = true; this.live = alive; this.mesh.visible = alive > 0;
  }
  clear() { for (const q of this.p) q.l = 0; this.live = 1; this.tick(.001); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
let PT = null; const puff = o => PT.puff(o);
function dust(x, y, z, n, s = 1, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.4, 2.4) * s; puff({ x, y: y + .06, z, vx: Math.cos(a) * v + vx * .16, vy: rnd(.2, 1.3) * s, vz: Math.sin(a) * v + vz * .16, L: rnd(.3, .7), s: rnd(.08, .2) * s, gw: 1.1 * s, g: -.4, k: 0, r: .74, gr: .62, b: .5, a: rnd(.08, .2), drag: 3 }); } }
function sparks(x, y, z, n, vx, vz, c) { for (let i = 0; i < n; i++) puff({ x, y: y + .05, z, vx: vx * rnd(.1, .7) + rnd(-2, 2), vy: rnd(.6, 4), vz: vz * rnd(.1, .7) + rnd(-2, 2), L: rnd(.15, .45), s: rnd(.03, .07), g: 14, k: 1, r: c ? c[0] : 5, gr: c ? c[1] : 2.3, b: c ? c[2] : .7, a: 1, fl: y + .02 }); }
/* Всплеск: корона капель, крупные брызги по ходу движения и облако водяной пыли */
function splash(x, y, z, n, s, vx, vz) {
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), big = i % 5 === 0, v = (big ? rnd(.4, 1.6) : rnd(1.1, 3.2)) * s; puff({ x: x + Math.cos(a) * .14, y: y + .08, z: z + Math.sin(a) * .14, vx: Math.cos(a) * v + vx * .24, vy: (big ? rnd(2.4, 5.2) : rnd(1.2, 3.6)) * s, vz: Math.sin(a) * v + vz * .24, L: rnd(.3, .8), s: big ? rnd(.026, .052) : rnd(.012, .032), g: 15, k: 2, r: .78, gr: .76, b: .78, a: rnd(.5, .95), fl: y + .05 }); }
  for (let i = 0; i < n * .22; i++) { const a = rnd(0, TAU); puff({ x: x + Math.cos(a) * .2, y: y + .12, z: z + Math.sin(a) * .2, vx: Math.cos(a) * 1.2 * s + vx * .3, vy: rnd(.6, 1.9) * s, vz: Math.sin(a) * 1.2 * s + vz * .3, L: rnd(.22, .5), s: rnd(.10, .22) * s, gw: 1.5 * s, g: 5, k: 0, r: .95, gr: .92, b: .90, a: rnd(.10, .22), drag: 2.4 }); }
}

/* Шлейфы от рук и ног. Стиль задаёт купленный эффект */
const FXS = {
  '': { n: 16, w: [.028, .040], from: 14.4, to: 21, a: .34, c: [1, .82, .62], follow: 85 },
  vozduh: { n: 30, w: [.050, .062], from: 7.5, to: 14, a: .46, c: [.80, .93, 1.0], c2: [.45, .72, 1.0], follow: 52, helix: 1 },
  iskry: { n: 22, w: [.026, .036], from: 6.5, to: 13, a: .85, c: [1.9, 1.05, .32], c2: [1.2, .34, .05], follow: 66, ember: 1 },
  tok: { n: 22, w: [.030, .034], from: 6.0, to: 12, a: 1.0, c: [.55, 1.9, 2.3], c2: [.75, .35, 2.2], follow: 62, jag: 1 }
};
class Trails {
  constructor(world, fx, pt) {
    const S = this.S = FXS[fx || ''], n = this.n = S.n, k = this.k = S.helix ? 6 : 4, g = new THREE.BufferGeometry(), I = []; this.pt = pt; this.p = Array.from({ length: k }, () => Array.from({ length: n }, () => V3(0, 0, 0))); this.j = ['lha', 'rha', 'lan', 'ran']; this.t = 0; this.jt = 0; this.J = Array.from({ length: k * n * 3 }, () => 0);
    for (let q = 0; q < k; q++) for (let i = 0; i < n - 1; i++) { const a = (q * n + i) * 3; for (const o of [0, 1]) I.push(a + o, a + o + 1, a + o + 3, a + o + 1, a + o + 4, a + o + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k * n * 9), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(k * n * 12), 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    this.m = new THREE.Mesh(g, airMat()); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.layers.set(2); this.m.visible = false; world.add(this.m);
  }
  head(q, R, out) { if (q < 4) return R.J[this.j[q]].getWorldPosition(out); R.J.chest.getWorldPosition(out); const a = this.t * 13 + (q - 4) * PI; _c.set(Math.cos(a), Math.sin(a) * .9, 0).applyQuaternion(R.J.root.quaternion).multiplyScalar(.42); return out.add(_c); }
  reset(R) { this.p.forEach((l, q) => { this.head(q, R, _a); l.forEach(p => p.copy(_a)); }); }
  tick(R, S, dt, cam, scroll) { // scroll — бег на месте в примерочной: шлейф уносит назад
    const Z = this.S, sp = scroll || Math.hypot(S.vx, S.vy * .6, S.vz), k = sstep(Z.from, Z.to, sp) * (S.alive === false ? 0 : 1), n = this.n, A = this.m.geometry.attributes.position, C = this.m.geometry.attributes.color; this.t += dt; this.jt -= dt; this.m.visible = k > .01; if (!this.m.visible) { this.reset(R); return; }
    if (Z.jag && this.jt <= 0) { this.jt = .045; for (let i = 0; i < this.J.length; i++) this.J[i] = rnd(-1, 1); }
    const f = 1 - Math.exp(-dt * Z.follow); if (scroll) _zz.set(0, 0, 1).applyQuaternion(R.J.root.quaternion).multiplyScalar(scroll * dt);
    this.p.forEach((l, q) => {
      this.head(q, R, _a); for (let i = n - 1; i > 0; i--) { l[i].lerp(l[i - 1], f); if (scroll) l[i].add(_zz); } l[0].copy(_a); const w0 = q < 4 ? Z.w[q >> 1] : .05;
      for (let i = 0; i < n; i++) {
        _b.subVectors(l[Math.max(i - 1, 0)], l[Math.min(i + 1, n - 1)]); _c.subVectors(cam, l[i]); _d.crossVectors(_b, _c); const L = _d.length(), t = i / (n - 1), z = q * n + i; _d.multiplyScalar(L > 1e-6 ? w0 * (Z.jag ? 1 - t * .3 : 1 - t * .5) / L : 0); let x = l[i].x, y = l[i].y, zz = l[i].z; if (Z.jag) { const e = .085 * sat(i / 3); x += this.J[z * 3] * e; y += this.J[z * 3 + 1] * e; zz += this.J[z * 3 + 2] * e; }
        _d.multiplyScalar(1.35); A.setXYZ(z * 3, x + _d.x, y + _d.y, zz + _d.z); A.setXYZ(z * 3 + 1, x, y, zz); A.setXYZ(z * 3 + 2, x - _d.x, y - _d.y, zz - _d.z); const c2 = Z.c2 || Z.c, a = k * Z.a * Math.sin((1 - t) * PI * .5) * sat(i / 2) * (q > 3 ? .5 : 1) * (Z.jag ? .55 + .45 * Math.abs(this.J[z * 3]) : 1); for (const o of [0, 1, 2]) C.setXYZW(z * 3 + o, lerp(Z.c[0], c2[0], t), lerp(Z.c[1], c2[1], t), lerp(Z.c[2], c2[2], t), o === 1 ? a : 0);
      }
    });
    A.needsUpdate = C.needsUpdate = true;
    if (Z.ember && this.pt) { this.em = (this.em || 0) + dt * 70 * k; while (this.em > 1) { this.em--; const l = this.p[2 + (Math.random() * 2 | 0)][Math.random() * 5 | 0], bv = scroll ? _zz.clone().multiplyScalar(.8 / Math.max(dt, .001)) : _zz.set(S.vx * .35, 0, S.vz * .35); this.pt.puff({ x: l.x + rnd(-.1, .1), y: l.y + rnd(0, .2), z: l.z + rnd(-.1, .1), vx: bv.x + rnd(-.7, .7), vy: rnd(.3, 2.2), vz: bv.z + rnd(-.7, .7), L: rnd(.35, .95), s: rnd(.018, .045), g: 2.4, k: 1, r: rnd(3, 6), gr: rnd(1.4, 2.6), b: .4, a: 1, drag: 1.2 }); } }
    if (Z.jag && this.pt && Math.random() < dt * 26 * k) { const l = this.p[Math.random() * 4 | 0][Math.random() * 8 | 0]; this.pt.puff({ x: l.x, y: l.y, z: l.z, vx: rnd(-1, 1), vy: rnd(-.5, 1), vz: rnd(-1, 1), L: rnd(.08, .2), s: rnd(.03, .08), k: 1, r: 1.2, gr: 3.4, b: 4.6, a: 1 }); }
  }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); }
}
let _air = null; const airMat = () => _air || (_air = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));

/* Воздух: штрихи стоят в мире, а мы пролетаем сквозь них */
const Wind = {
  n: 44, l: [], m: null,
  build() { const N = this.n, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < N; i++) { const a = i * 4; I.push(a, a + 1, a + 2, a, a + 2, a + 3); this.l.push({ p: V3(0, -99, 0), l: 1 }); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 16), 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); this.m = new THREE.Mesh(g, airMat()); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.layers.set(2); scene.add(this.m); },
  tick(sp, cam) {
    const kw = sstep(14, 23, sp); this.m.visible = kw > .01 && !REDUCED; if (!this.m.visible) return; const A = this.m.geometry.attributes.position, C = this.m.geometry.attributes.color, s = sp || 1, dx = P.vx / s, dy = P.vy * .6 / s, dz = P.vz / s; camera.getWorldDirection(_d);
    this.l.forEach((w, i) => { _a.subVectors(w.p, cam); if (_a.dot(_d) < 0 || _a.lengthSq() > 34 * 34) { const r = rnd(2.2, 7), a = rnd(0, TAU), ux = -dz, uz = dx; w.p.set(cam.x + dx * rnd(12, 32) + ux * Math.cos(a) * r, cam.y + dy * 12 + Math.sin(a) * r, cam.z + dz * rnd(12, 32) + uz * Math.cos(a) * r); w.l = rnd(.8, 2.6); _a.subVectors(w.p, cam); }
      const L = w.l * (.5 + sp * .05); _b.set(dx * L, dy * L, dz * L); _c.crossVectors(_b, _a).normalize().multiplyScalar(.010); const p = w.p; A.setXYZ(i * 4, p.x + _c.x, p.y + _c.y, p.z + _c.z); A.setXYZ(i * 4 + 1, p.x - _c.x, p.y - _c.y, p.z - _c.z); A.setXYZ(i * 4 + 2, p.x + _b.x - _c.x, p.y + _b.y - _c.y, p.z + _b.z - _c.z); A.setXYZ(i * 4 + 3, p.x + _b.x + _c.x, p.y + _b.y + _c.y, p.z + _b.z + _c.z); for (let q = 0; q < 4; q++) C.setXYZW(i * 4 + q, 1, .93, .85, q < 2 ? 0 : kw * .30); });
    A.needsUpdate = C.needsUpdate = true;
  }
};
/* Контактная тень: темнее у самых ступней; в полёте показывает точку приземления */
const Blob = {
  build() { this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uA: { value: 0 }, uR: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform float uA,uR; void main(){ float r=length(vU); if(r>1.0) discard; float a=pow(1.0-r,1.4)*uA+smoothstep(0.12,0.0,abs(r-0.80))*uR; gl_FragColor=vec4(vec3(0.012,0.014,0.022),a); }' })); this.m.renderOrder = 4; this.m.layers.set(2); this.m.frustumCulled = false; scene.add(this.m); this.near = []; },
  at(x, y, z, sz) { this.m.position.set(x, y, z); this.m.scale.set(sz, 1, sz); },
  tick(x, y, z, air) { let top = -99; for (const b of gather(x - .2, x + .2, z - .2, z + .2, this.near)) if (b.y1 <= y + .25 && b.y1 > top && x > b.x0 - .1 && x < b.x1 + .1 && z > b.z0 - .1 && z < b.z1 + .1) top = b.y1; const h = y - top, u = this.m.material.uniforms; this.m.visible = top > -50 && h < 26; if (!this.m.visible) return; this.at(x, top + .066, z, lerp(1.15, 1.7, sat(h / 6))); u.uA.value = lerp(.62, .30, sat(h / 3)); u.uR.value = air ? .34 * sstep(.8, 3, h) : 0; }
};

/* Чекпоинты: световой столб и кольцо; следующий виден издалека */
const Gates = [];
function buildGates() {
  const mat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(1, .3, .1) }, uT: U.time, uA: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vU; uniform vec3 uC; uniform float uT,uA; void main(){ float b=pow(1.0-vU.y,2.2), s=0.75+0.25*sin(vU.y*70.0-uT*5.0); gl_FragColor=vec4(uC*(b*s*0.85+smoothstep(0.035,0.0,vU.y)*1.6)*uA,0.0); }' });
  const pt = CPS.map((c, i) => ({ x: c.x, y: c.y, z: c.z, r: 1.5, h: 16, i })); if (FIN) pt.push({ ...FIN, r: 6.6, h: 34, i: CPS.length });
  for (const p of pt) { if (p.i === 0) { Gates.push(null); continue; } const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, p.h, 40, 1, true), mat()); m.position.set(p.x, p.y + p.h / 2 + .09, p.z); m.renderOrder = 6; m.layers.set(2); m.visible = false; scene.add(m); Gates.push(m); }
}
const gateOn = k => Gates.forEach((g, i) => { if (g) { g.visible = k && i > RUN.cp && i <= RUN.cp + 2; g.material.uniforms.uC.value.setRGB(1, .3, .1); g.material.uniforms.uA.value = i === RUN.cp + 1 ? 1 : .35; } });

/* Птицы, вентиляторы, катера, пар, дроны, маяки */
const Live = {};
function inst(mat, B, n) { const grp = new THREE.Group(); B.build(grp, { dynamic: 1 }); return grp.children.map(c => { const im = new THREE.InstancedMesh(c.geometry, M[c.material.name] || mat, n); im.frustumCulled = false; im.castShadow = mat === M.metal; scene.add(im); return im; }); }
function buildLive() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.26, 0, .02, .2, -.30, .03, -.04, 0, 0, -.26, -.30, .03, -.04, -.66, 0, .10, 0, 0, -.26, .30, .03, -.04, 0, .02, .2, 0, 0, -.26, .66, 0, .10, .30, .03, -.04], 3));
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: U.time }, vertexShader: 'uniform float uT; varying float vX; void main(){ vec3 p=position; float f=float(gl_InstanceID), g=max(0.0,sin(uT*0.7+f*1.7))*0.85+0.15; vX=abs(p.x); p.y+=(vX*vX*1.1+vX*0.35)*sin(uT*(8.0+mod(f,5.0))+f*2.1-vX*1.2)*g; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.0); }', fragmentShader: 'varying float vX; void main(){ gl_FragColor=vec4(mix(vec3(0.16,0.15,0.17),vec3(0.05,0.045,0.055),vX*1.5),1.0); }' });
  Live.birds = new THREE.InstancedMesh(g, m, 60); Live.birds.frustumCulled = false; scene.add(Live.birds); Live.fl = [[34, 52, -62, 30, .3], [70, 50, -230, 40, -.24], [190, 44, -300, 46, .22], [90, 60, -400, 44, -.27], [46, 47, -20, 17, -.42]];
  const B = new Batch(1e6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; _m.makeRotationY(a).setPosition(Math.cos(-a) * .2, .2, Math.sin(-a) * .2); B.geo('metal', new THREE.BoxGeometry(.02, .3, .1), _m); } B.cyl('metal', 0, .35, .46, 0, .25, .08, { seg: 14 }); B.cyl('metal', 0, 0, .06, 0, .25, .25, { seg: 14 });
  Live.fans = inst(M.metal, B, FANS.length)[0]; Live.fans.layers.set(2); Live.fans.visible = FANS.length > 0;
  const D = new Batch(1e6); D.box('flat', -.22, .22, 0, .13, -.30, .30, { tint: [.92, .92, .94] }); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { D.rod('flat', V3(i * .15, .1, j * .2), V3(i * .52, .14, j * .52), .022, [.2, .2, .23], 5); D.cyl('flat', i * .52, .17, .18, j * .52, .30, .30, { seg: 14, tint: [.28, .3, .34] }); D.cyl('flat', i * .52, .10, .19, j * .52, .045, .045, { seg: 8, tint: [.15, .15, .17] }); } D.box('beacon', -.05, .05, -.05, -.005, -.28, -.18);
  Live.drones = inst(M.flat, D, 5); Live.dr = [[20, 47, -100, 9, .22], [-8, 50, -205, 12, -.17], [118, 48, -240, 13, .19], [116, 46, -420, 12, -.2], [64, 45, -470, 10, .24]];
}
let steamT = 0;
function updateLive(dt) {
  const t = U.time.value; let k = 0; for (const [x, y, z, r, w] of Live.fl) for (let i = 0; i < 12; i++, k++) { const a = t * w + i * .13 + Math.sin(i * 7) * .2, R = r + Math.sin(i * 3.7) * 6; _m.makeRotationY(-a + (w > 0 ? PI : 0)).setPosition(x + Math.cos(a) * R, y + Math.sin(t * .6 + i) * 2 + (i % 4) * 1.2, z + Math.sin(a) * R); Live.birds.setMatrixAt(k, _m); } Live.birds.instanceMatrix.needsUpdate = true;
  const cx = camera.position.x, cz = camera.position.z; let moved = false; FANS.forEach((f, i) => { if (Math.abs(f.x - cx) + Math.abs(f.z - cz) > 110) return; moved = true; _m.makeRotationY(t * f.s).setPosition(f.x, f.y, f.z); Live.fans.setMatrixAt(i, _m); }); if (moved) Live.fans.instanceMatrix.needsUpdate = true;
  Live.dr.forEach(([x, y, z, r, w], i) => { const a = t * w + i * 2; _q.setFromEuler(new THREE.Euler(.10 * Math.cos(a * 2), -a, .16)); _m.compose(_a.set(x + Math.cos(a) * r, y + Math.sin(a * 1.7) * 1.4, z + Math.sin(a) * r * 1.5), _q, _b.set(1, 1, 1)); for (const q of Live.drones) q.setMatrixAt(i, _m); }); for (const q of Live.drones) q.instanceMatrix.needsUpdate = true;
  for (const b of BOATS) { b.o = (b.o + b.sp * dt) % (b.span * 2); const o = b.o - b.span; b.g.position.set(b.x + b.dx * o, -.35 + Math.sin(t * 1.1 + b.x) * .1, b.z + b.dz * o); b.g.rotation.z = Math.sin(t * .8 + b.z) * .02; }
  if ((steamT -= dt) < 0) { steamT = .09; for (const s of STEAM) if (Math.abs(s.x - cx) + Math.abs(s.z - cz) < 90) puff({ x: s.x, y: s.y, z: s.z, vx: rnd(.3, .9), vy: rnd(.9, 1.7), vz: rnd(-.2, .3), L: rnd(1.6, 2.9), s: .24, gw: 1.0, k: 0, r: 1.0, gr: .88, b: .78, a: rnd(.10, .20) }); }
  Wheel.tick(t); M.beacon.emissiveIntensity = Math.sin(t * 3.2) > .2 ? 6 : .3;
  for (const b of BOUNCERS) { b.g.position.y = b.y + b.d; b.tv *= Math.exp(-6 * dt); const n = b.wall, q = b.d * .12; b.g.rotation.set(0, 0, 0); if (n === 'px') b.g.rotation.z = -q; else if (n === 'nx') b.g.rotation.z = q; else if (n === 'pz') b.g.rotation.x = q; else if (n === 'nz') b.g.rotation.x = -q; else b.g.rotation.z = -b.tv * Math.abs(b.d) * .15; }
}
