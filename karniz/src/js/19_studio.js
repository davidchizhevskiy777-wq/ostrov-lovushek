
/* ---------- 19. Примерочная: отдельная сцена, тот же рендерер ---------- */
const actor = o => ({ st: 'ground', t: 0, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, yaw: 0, squash: 0, wn: [1, 0], wt: [0, 1], wa: 0, m: null, vaultK: 0, slam: false, dashT: 0, kickT: 0, jumped: false, perfT: 9, gcol: null, alive: true, ...o });
const Studio = {
  sc: null, cam: null, key: null, R: null, A: null, run: false, rk: 0, yaw: .5, tyaw: .5, zoom: 1, tz: 1, foc: 'all', drag: new Map(), pinch: 0, spin: 0, thumbs: new Map(), queue: [], focus: V3(0, .95, 0),
  build() {
    const s = this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    /* панорама города: снимок с крыши, чуть мягче модели, как в портретной съёмке; он же даёт отражения */
    const cc = new THREE.CubeCamera(.5, 600, new THREE.WebGLCubeRenderTarget(TOUCH ? 384 : 640, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); cc.position.set(12, 47, 2); cc.layers.set(0); cc.children.forEach(c => c.layers.set(0)); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; cc.update(renderer, scene); renderer.shadowMap.autoUpdate = au;
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromCubemap(cc.renderTarget.texture).texture; pm.dispose(); s.environment = this.env; s.environmentIntensity = .75; s.background = cc.renderTarget.texture; s.backgroundIntensity = .70; this.cc = cc;
    const key = this.key = new THREE.DirectionalLight(new THREE.Color(1, .86, .72), 3.0); key.position.set(2.6, 4.2, -2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -.8, near: .5, far: 12 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; s.add(key, key.target); key.target.position.y = .9;
    const rim = new THREE.DirectionalLight(new THREE.Color(1, .55, .28), 4.2); rim.position.set(-3, 2.6, 3.2); s.add(rim, rim.target); const rim2 = new THREE.DirectionalLight(new THREE.Color(.32, .82, .95), 2.2); rim2.position.set(3.4, 1.8, 2.8); s.add(rim2, rim2.target); s.add(new THREE.HemisphereLight(new THREE.Color(.7, .8, 1), new THREE.Color(.30, .26, .26), .9)); this.lights = [key, rim, rim2];
    /* подиум: бетонная плита с оранжевой кромкой — тот же карниз */
    const std = o => new THREE.MeshStandardMaterial(o), p = this.pod = new THREE.Group(), disk = (r0, r1, y0, y1, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, y1 - y0, 72), m); q.position.y = (y0 + y1) / 2; q.receiveShadow = true; p.add(q); return q; };
    disk(1.16, 1.20, -.16, 0, std({ color: 0x50565f, roughness: .34, metalness: .25 })); disk(1.215, 1.215, -.075, -.045, new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff5a1c, emissiveIntensity: 2.2 })); disk(1.5, 1.62, -.34, -.16, std({ color: 0x262b34, roughness: .5, metalness: .3 })); disk(9, 9, -.40, -.34, std({ color: 0x1b2029, roughness: .22, metalness: .35 })); s.add(p);
    this.pt = new Particles(260, s, 0);
  },
  key_: '',
  /* примерка живёт отдельно от купленного: закрыл без подтверждения — всё как было */
  open() { this.gear = { ...Prof.d.gear }; this.char = Prof.d.char; if (!this.R) { this.A = actor(); this.R = createRunner(this.char, this.gear, this.sc); for (const m of this.R.meshes) m.layers.set(0); } this.sync(); this.yaw = this.tyaw = PI + .45; this.zoom = this.tz = 1; this.rk = this.run ? 1 : 0; Post.cut = true; },
  sync() { const R = this.R; if (!applyEquipment(R, this.char, this.gear) && this.tr && this.tr.fx === (this.gear.fx || '')) { this.layers(); return; } this.layers(); if (this.tr) this.tr.dispose(); this.tr = new Trails(this.sc, this.gear.fx || '', this.pt); this.tr.fx = this.gear.fx || ''; this.tr.m.layers.set(0); this.tr.reset(R); },
  layers() { const R = this.R; for (const m of [...R.meshes, ...R.extra, ...R.strips.map(s => s.m)]) m.layers.set(0); },
  look(char, gear) { this.char = char; this.gear = { ...gear }; this.sync(); },
  close() { if (!this.R) return; if (this.tr) { this.tr.dispose(); this.tr = null; } disposeCharacter(this.R); this.R = null; this.pt.clear(); this.drag.clear(); },
  frame(slot) { this.foc = slot || 'all'; this.tz = { all: 1, scarf: .56, shoes: .5, pack: .62, fx: 1.08 }[this.foc] ?? 1; this.tyaw = slot === 'pack' ? .5 : slot === 'fx' ? PI * .5 + .25 : slot === 'scarf' ? PI + .6 : slot === 'shoes' ? PI + 1.0 : PI + .45; let d = angDiff(this.yaw, this.tyaw); this.tyaw = this.yaw + d; },
  tick(dt) {
    const A = this.A, R = this.R; if (!R) return; this.drainThumbs(); this.rk = lerp(this.rk, this.run ? 1 : 0, damp(3.4, dt)); const v = this.rk > .04 ? 13.5 * this.rk : 0; A.vz = -v; A.face = 0; A.t += dt; A.yaw = lerp(A.yaw, 0, damp(6, dt)); updateCharacter(R, A, dt, 1);
    if (this.spin) { this.tyaw += this.spin * dt; this.spin *= Math.exp(-3 * dt); if (Math.abs(this.spin) < .02) this.spin = 0; } this.yaw = lerp(this.yaw, this.tyaw, damp(9, dt)); this.zoom = lerp(this.zoom, this.tz, damp(6, dt));
    /* свободная часть экрана: где стоит модель, решает разметка магазина */
    const port = VIEW.h > VIEW.w, box = $('stage').getBoundingClientRect(), cx = ((box.left + box.width / 2) / VIEW.w * 2 - 1), cy = -((box.top + box.height / 2) / VIEW.h * 2 - 1), fr = Math.max(.25, box.height / VIEW.h), y = lerp(this.focus.y, { all: .95, scarf: 1.32, shoes: .26, pack: 1.22, fx: .92 }[this.foc] ?? .95, damp(6, dt)); this.focus.y = y;
    const f = 30, t = Math.tan(f * PI / 360), H = 2.35 * this.zoom / fr, d = Math.max(1.0, H / (2 * t)), c = this.cam; c.fov = f; const el = .10 + (1 - this.zoom) * .05; c.position.set(Math.sin(this.yaw) * d * Math.cos(el), y + Math.sin(el) * d, Math.cos(this.yaw) * d * Math.cos(el)); c.up.set(0, 1, 0); c.lookAt(0, y, 0); c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -cx; c.projectionMatrix.elements[9] = -cy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld(); void port;
    if (this.tr) this.tr.tick(R, A, dt, c.position, v > 6 ? v * (this.gear.fx ? 1 : 1.12) : 0); this.pt.tick(dt); for (const l of this.lights) if (l.o0) l.position.copy(l.o0); // свет вращается вместе с камерой, поэтому контровой всегда сзади
    const q = this.yaw - PI; this.lights.forEach((l, i) => { const p = [[2.6, 4.2, -2.4], [-3, 2.6, 3.2], [3.4, 1.8, 2.8]][i]; l.position.set(p[0] * Math.cos(q) + p[2] * Math.sin(q), p[1], -p[0] * Math.sin(q) + p[2] * Math.cos(q)); });
  },
  draw(dt) { if (this.R) Post.render(this.sc, this.cam, dt, 0, { studio: 1 }); },
  /* превью рисует основной рендерер прямо на экранный холст до вывода кадра и сразу копирует в картинку */
  thumb(id, cb) { const t = this.thumbs.get(id); if (t && t !== 1) { cb(t); return; } this.queue.push([id, cb]); },
  drainThumbs() { if (!this.queue.length) return; const [id, cb] = this.queue.shift(); let c = this.thumbs.get(id); if (!c) { c = this.shoot(id); this.thumbs.set(id, c); } cb(c); },
  shoot(id) {
    const ch = CHARS[id], it = ITEMS[id], W_ = 176, out = cv(W_, W_), g = out.getContext('2d'); if (it && it.slot === 'fx') { this.paintFx(id, g, W_); return out; }
    const gear = { scarf: null, shoes: null, pack: null, fx: null }; if (it) gear[it.slot] = id; const R = createRunner(ch ? id : 'iskra', gear, this.sc), A = actor({ idle: 'still' }); for (const m of [...R.meshes, ...R.extra, ...R.strips.map(s => s.m)]) m.layers.set(0); R.idle = 1; if (this.R) showRunner(this.R, false); const tv = this.tr && this.tr.m.visible; if (this.tr) this.tr.m.visible = false; this.pod.visible = false; const pv = this.pt.mesh.visible; this.pt.mesh.visible = false;
    for (let i = 0; i < 26; i++) { A.vx = it && it.slot === 'scarf' ? -5 : 0; A.face = 0; A.st = 'ground'; const v = A.vx; A.vx = 0; updateCharacter(R, A, 1 / 60); void v; }
    const view = ch ? [PI + .5, 1.50, 1.05, 0] : { scarf: [.55, 1.28, .95, 0], shoes: [PI + 1.05, .10, .62, 0], pack: [.55, 1.22, .92, 0] }[it.slot], [a, y, h] = view, c = new THREE.PerspectiveCamera(24, 1, .1, 30), d = h / (2 * Math.tan(12 * PI / 180)); c.position.set(Math.sin(a) * d, y + d * .12, Math.cos(a) * d); c.lookAt(0, y, 0);
    const bg = this.sc.background, bi = this.sc.backgroundIntensity; this.sc.background = new THREE.Color(ch ? 0x222b3b : 0x1d2636); this.sc.backgroundIntensity = 1; const px = Math.min(W_ * 2, Math.floor(Math.min(VIEW.w, VIEW.h) * renderer.getPixelRatio())), pr = renderer.getPixelRatio(), q = a - PI, L = this.lights.map(l => l.position.clone()); this.lights.forEach((l, i) => { const p = [[2.6, 4.2, -2.4], [-3, 2.6, 3.2], [3.4, 1.8, 2.8]][i]; l.position.set(p[0] * Math.cos(q) + p[2] * Math.sin(q), p[1], -p[0] * Math.sin(q) + p[2] * Math.cos(q)); });
    renderer.setRenderTarget(null); renderer.setViewport(0, 0, px / pr, px / pr); renderer.setScissor(0, 0, px / pr, px / pr); renderer.setScissorTest(true); renderer.render(this.sc, c); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, W_, W_);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, VIEW.w, VIEW.h); this.sc.background = bg; this.sc.backgroundIntensity = bi; this.lights.forEach((l, i) => l.position.copy(L[i])); this.pod.visible = true; if (this.R) showRunner(this.R, true); if (this.tr) this.tr.m.visible = tv; this.pt.mesh.visible = pv; disposeCharacter(R); return out;
  },
  paintFx(id, g, W) {
    const z = g.createLinearGradient(0, 0, W, W); z.addColorStop(0, '#22304a'); z.addColorStop(1, '#141b29'); g.fillStyle = z; g.fillRect(0, 0, W, W); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; const R = mulberry(id.length * 7);
    if (id === 'vozduh') for (let i = 0; i < 7; i++) { for (let k = 0; k < 22; k++) { const t = k / 22, t2 = (k + 1) / 22, y = u => W * (.24 + i * .085) + Math.sin(u * 5 + i * .8) * W * .07 * (1 - u * .4); g.strokeStyle = `rgba(${170 - i * 8},${215},255,${.5 * (1 - t)})`; g.lineWidth = lerp(i % 3 ? 5 : 9, 1, t); g.beginPath(); g.moveTo(W * (.90 - t * .82), y(t)); g.lineTo(W * (.90 - t2 * .82), y(t2)); g.stroke(); } }
    else if (id === 'iskry') { for (let i = 0; i < 90; i++) { const t = Math.pow(R(), .8), x = W * (.88 - t * .8), y = W * (.66 - t * .30) + (R() - .5) * W * (.12 + t * .5), r = lerp(4.5, 1.2, t) * (.5 + R()); const q = g.createRadialGradient(x, y, 0, x, y, r * 3); q.addColorStop(0, `rgba(255,${220 - t * 90 | 0},120,${1 - t * .5})`); q.addColorStop(.3, `rgba(255,${150 - t * 60 | 0},40,${.7 - t * .4})`); q.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = q; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); } }
    else for (const [c, w, a] of [['120,90,255', 9, .25], ['90,220,255', 4.5, .6], ['235,255,255', 1.6, 1]]) { const Q = mulberry(5); for (let k = 0; k < 4; k++) { g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 11; i++) g.lineTo(W * (.93 - i * .08), W * (.22 + k * .18) + (Q() - .5) * W * .17 * (i ? 1 : .1)); g.stroke(); } }
  },
  /* вращение пальцем и мышью, колесо и щипок — приближение */
  bind(el) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (z) { } this.drag.set(e.pointerId, [e.clientX, e.clientY]); this.spin = 0; this.pinch = this.gap(); });
    el.addEventListener('pointermove', e => { const p = this.drag.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0]; p[0] = e.clientX; p[1] = e.clientY; if (this.drag.size === 1) { this.tyaw -= dx * .0105; this.spin = -dx * .30; } else { const g = this.gap(); if (this.pinch > 0 && g > 0) this.tz = clamp(this.tz * this.pinch / g, .38, 1.3); this.pinch = g; } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { this.drag.delete(e.pointerId); this.pinch = this.gap(); });
    el.addEventListener('wheel', e => { e.preventDefault(); this.tz = clamp(this.tz * Math.exp(e.deltaY * .0011), .38, 1.3); }, { passive: false });
    el.addEventListener('keydown', e => { if (e.code === 'ArrowLeft') this.tyaw -= .35; else if (e.code === 'ArrowRight') this.tyaw += .35; else if (e.code === 'ArrowUp') this.tz = clamp(this.tz * .88, .38, 1.3); else if (e.code === 'ArrowDown') this.tz = clamp(this.tz * 1.14, .38, 1.3); else return; e.preventDefault(); });
  },
  gap() { if (this.drag.size < 2) return 0; const [a, b] = [...this.drag.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }
};
