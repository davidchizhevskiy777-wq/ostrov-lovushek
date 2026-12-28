
/* ---------- 23. Свет, состояние игры, события, главный цикл, запуск ---------- */
var sun = null; let sunR = null, sunU = null, player = null, trails = null, canal, puddles, sky;
const G = { mode: 'load', base: 'menu', ready: false, dead: 0, fade: 0, acc: 0, last: 0, mt: 0, fly: 0, fixQ: false, hold: false };
function buildLights() {
  sun = new THREE.DirectionalLight(new THREE.Color(1.0, .74, .47), 5.4); sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); const e = 36; s.camera.left = -e; s.camera.right = e; s.camera.top = e; s.camera.bottom = -e; s.camera.near = 1; s.camera.far = 230; s.bias = -.00035; s.normalBias = .035; s.radius = 1.4; s.camera.layers.enable(1); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(.50, .62, .86), new THREE.Color(.52, .37, .27), .70)); sunR = V3(0, 1, 0).cross(SUN).normalize(); sunU = SUN.clone().cross(sunR).normalize();
}
function placeSun(x, y, z) { // карта теней едет за бегуном шагом в один тексель — тени не «плывут»
  const tx = 72 / sun.shadow.mapSize.x, a = Math.round((x * sunR.x + y * sunR.y + z * sunR.z) / tx) * tx, b = Math.round((x * sunU.x + y * sunU.y + z * sunU.z) / tx) * tx, c = x * SUN.x + y * SUN.y + z * SUN.z;
  sun.target.position.set(sunR.x * a + sunU.x * b + SUN.x * c, sunR.y * a + sunU.y * b + SUN.y * c, sunR.z * a + sunU.z * b + SUN.z * c); sun.position.copy(sun.target.position).addScaledVector(SUN, 130);
}
/* Бегун игрока одет в купленное и надетое, не в то, что примеряли */
function dressPlayer() {
  const d = Prof.d; if (!player) { player = createRunner(d.char, d.gear, scene); player.onStep = (s, v) => emit('step', s, v); } else applyEquipment(player, d.char, d.gear);
  const fx = d.gear.fx || ''; if (!trails || trails.fx !== fx) { if (trails) trails.dispose(); trails = new Trails(scene, fx, PT); trails.fx = fx; } trails.reset(player);
}
const applySet = k => { if (k === 'gfx') { const A = Post.A; Object.assign(A, { bad: 0, good: 0, wait: 8, since: 0, tried: 0 }); Post.apply(Post.start()); } else if (['shadow', 'refl', 'rays', 'bloom', 'blur'].includes(k)) Post.apply(); else if (/^v/.test(k) || k === 'mute') { Snd.vol(); document.body.classList.toggle('muted', Prof.d.set.mute); } else if (k === 'fps') $('fps').hidden = !Prof.d.set.fps; else if (k === 'left') document.body.classList.toggle('left', Prof.d.set.left); else if (k === 'btn' || k === 'btnA') { const r = document.documentElement.style; r.setProperty('--bk', Prof.d.set.btn); r.setProperty('--ba', Prof.d.set.btnA); } else if (k === 'refl') Post.apply(); };

/* --- переходы между режимами --- */
const SPOT = { x: 0, y: 0, z: 0, yaw: 0 };
function toSpot() { const s = SPOT; Object.assign(P, { x: s.x, y: s.y, z: s.z, ox: s.x, oy: s.y, oz: s.z, vx: 0, vy: 0, vz: 0, st: 'ground', t: 0, yaw: s.yaw, gcol: s.col, flow: 0, combo: 0, comboT: 0, squash: 0, top: s.y, alive: true, perfT: 9, slam: false, h: HSTAND, stun: 0 }); player.grp.updateMatrixWorld(true); }
function newRun() { // забег начинается с парапета: бегун спрыгивает на крышу
  Object.assign(RUN, { t: 0, on: false, cp: 0, falls: 0, tricks: 0, best: 0, vmax: 0, done: false, splits: [0] }); P.score = 0; RUN.id = Eco.begin(); respawn(true); toSpot(); P.vx = SPOT.hop[0]; P.vz = SPOT.hop[1]; P.vy = 3.4; P.st = 'air'; P.jumped = false; P.air = .2; P.coy = 0; P.wCd = 1; G.dead = 0; Ghost.prepare(); Ghost.begin(); Hud.reset(); gateOn(true); clearKeys();
}
function startGame(fromMenu) {
  if (!G.ready) return; Snd.init(); UI.show(''); UI.stack = []; newRun(); document.activeElement && document.activeElement.blur(); canvas.focus({ preventScroll: true }); if (TOUCH && !INSTALL.app()) fullscreen(true); G.acc = 0; Cam.snap(SPOT.cam);
  if (fromMenu && !REDUCED) { G.mode = 'fly'; G.fly = 0; G.f0 = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov }; Snd.whoosh(.6); } else { G.mode = 'play'; G.fade = 1; Hud.show(true); Hud.section(CPS[0].name); Post.cut = true; } Hud.show(true); lock(); G.last = performance.now();
}
function pauseGame() { if (G.mode === 'fly') G.mode = 'play'; if (G.mode !== 'play' || RUN.done) return; G.mode = 'pause'; clearKeys(); G.fade = 0; $('fade').style.opacity = 0; Hud.show(false); UI.stack = []; UI.render('pause'); UI.show('pause'); unlock(); UI.focus('pause'); Prof.save(); }
function resumeGame() { if (G.mode !== 'pause') return; UI.show(''); G.mode = 'play'; clearKeys(); Snd.init(); Hud.show(true); canvas.focus({ preventScroll: true }); lock(); G.last = performance.now(); G.acc = 0; }
function backToCp() { if (G.mode !== 'play' || RUN.done || G.dead > 0) return; if (!RUN.on) return; RUN.falls++; Snd.ui(1); respawn(); G.fade = 1; }
function toMenu() { G.mode = 'menu'; unlock(); clearKeys(); Eco.stats(); Prof.save(); RUN.done = false; RUN.on = false; RUN.cp = 0; Hud.show(false); Hud.hideHint(); gateOn(false); Ghost.free(); G.fade = 0; G.dead = 0; respawn(true); toSpot(); dressPlayer(); updateCharacter(player, P, .016, 1); for (const s of player.strips) s.reset(player); UI.stack = []; UI.sync(); UI.show('menu'); UI.focus('menu'); Cam.menu(G.mt); camera.updateMatrixWorld(); Probe.start(_b.set(P.x, P.y - 1, P.z)); Post.cut = true; }
function endRun() {
  G.mode = 'finish'; clearKeys(); const last = RUN.splits.slice(); Prof.d.rec.last = last; const r = Eco.finish(); if (!r) return; if (r.rec) Ghost.save(); Snd.fin(); if (r.better) setTimeout(() => Snd.record(), 700); gateOn(false); Ghost.vis(false); Hud.hideHint();
  setTimeout(() => { if (G.mode !== 'finish') return; unlock(); Hud.show(false); UI.finish(r); }, REDUCED ? 300 : 1500);
}

/* --- события физики → звук, частицы, камера, HUD --- */
const feet = () => [P.x, P.y, P.z];
Object.assign(FX, {
  go() { },
  step(s, v) {
    if (G.mode === 'menu') return; const [x, y, z] = feet(); if (P.st === 'wall') { Snd.step(P.wb ? P.wb.surf : 'c', v); dust(x - P.wn[0] * .3, y + .1, z - P.wn[1] * .3, 2, .5, P.vx, P.vz); return; }
    const q = puddleAt(x, y, z); if (q) { Snd.splash(.32 + v * .02); splash(x, y, z, 9 + v * .8 | 0, .5 + v * .038, P.vx, P.vz); ripple(x, y, z, .7 + v * .03); } else { Snd.step(P.gcol ? P.gcol.surf : 'c', v, .35); if (v > 9) dust(x, y, z, 2, .5, P.vx, P.vz); }
    if (player.fx === 'iskry' && v > 8 && !q) sparks(x, y, z, 5, P.vx * .5, P.vz * .5, [5, 2.6, .6]);
  },
  jump() { const [x, y, z] = feet(); Snd.jump(); if (puddleAt(x, y, z)) { Snd.splash(.7); splash(x, y, z, 26, .95, P.vx, P.vz); ripple(x, y, z, 1.2); } else dust(x, y, z, 6, .7, P.vx, P.vz); },
  land(b, imp, slam, roll, perf) {
    const [x, y, z] = feet(), k = sat(imp / 34), q = puddleAt(x, y, z, .2); Tasks.ground(); Cam.dipV -= 1.6 + k * k * 9; if (imp > 20) Cam.shake = Math.max(Cam.shake, k * k * (slam ? .75 : .5)); Snd.land(imp, b.surf);
    if (q) { Snd.splash(.6 + k * .8); splash(x, y, z, (slam ? 60 : 24) + k * 50 | 0, .9 + k * (slam ? 1.5 : .8), P.vx, P.vz); ripple(x, y, z, 1 + k * 1.6); if (slam) ripple(x + .3, y, z + .2, 2); } else { dust(x, y, z, 5 + k * 12 | 0, .6 + k * .5, P.vx, P.vz); if (b.surf === 'm' && imp > 14) sparks(x, y, z, 12, P.vx, P.vz); }
    if (slam && !q) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; puff({ x, y: y + .08, z, vx: Math.cos(a) * 8, vy: .3, vz: Math.sin(a) * 8, L: .42, s: .16, gw: 1.8, drag: 5, k: 0, r: .85, gr: .7, b: .56, a: .24 }); } if (player.fx === 'tok' && imp > 14) zap(x, y + .1, z, 14); if (perf) Snd.perfect();
  },
  hurt() { Snd.hurt(); Cam.shake = .7; Hud.tryHint('roll'); },
  kick(nx, nz) { Snd.kick(); Cam.kick = Math.max(Cam.kick, .5); const x = P.x - nx * .3, z = P.z - nz * .3; dust(x, P.y + .3, z, 9, .9, nx * 12, nz * 12); if (P.wb && P.wb.surf !== 'c') sparks(x, P.y + .3, z, 14, nx * 8, nz * 8); if (player.fx === 'tok') zap(x, P.y + .5, z, 20); },
  wallOn(nx, nz) { Snd.grab(); dust(P.x - nx * .3, P.y + .6, P.z - nz * .3, 6, .6); if (player.fx === 'tok') zap(P.x - nx * .3, P.y + 1, P.z - nz * .3, 16); },
  vault(s) { Snd.vault(); if (s === 'm') Snd.o('triangle', 480, 420, .1, .18); }, grab() { Snd.grab(); }, roll() { Snd.roll(); Tasks.ground(); }, dash() { Snd.whoosh(1.1); Cam.kick = 1; }, slamStart() { Snd.slam(); },
  slide() { Snd.whoosh(.5); const [x, y, z] = feet(); if (puddleAt(x, y, z, .2)) ripple(x, y, z, 1.4); }, pad(b, imp) { Snd.creak(); Tasks.ground(); Cam.dipV -= 2 + imp * .06; }, bounce(imp) { Snd.boing(sat(imp / 30)); Cam.dipV += 3; dust(P.x, P.y, P.z, 10, .9); },
  trick(n, c) { Hud.trick(n, c); Eco.trick(n, c); },
  checkpoint(c) {
    for (let i = 1; i < c.i; i++) if (RUN.splits[i] === undefined) RUN.splits[i] = RUN.t; Snd.cp(); Hud.cp(); Hud.section(c.name); const q = Prof.d.rec.splits; Hud.split(q.length === CPS.length + 1 && q[c.i] > 0 ? RUN.t - q[c.i] : null); Eco.checkpoint(c.i); Eco.stats();
    const g = Gates[c.i]; if (g) { g.visible = true; g.material.uniforms.uC.value.setRGB(.2, .95, .9); g.material.uniforms.uA.value = 1.4; setTimeout(() => { if (G.mode === 'play' || G.mode === 'pause') gateOn(true); }, 450); }
  },
  credits(n) { Hud.note(`+${n} ${plural(n, 'кредит', 'кредита', 'кредитов')}`, ''); setTimeout(() => Snd.coin(), 260); },
  task(t) { Snd.task(); if (G.mode === 'play' || G.mode === 'finish') Hud.note('Задание выполнено', t.n, 'task'); else UI.toast(`Задание выполнено: ${t.n}`); },
  taskStep(t, v) { if (G.mode === 'play') Hud.note(t.n, `${v} / ${t.max}`, 'task'); },
  level(l, pay) { Snd.level(); if (G.mode === 'play') Hud.note(`Уровень ${l}`, `+${pay} кредитов`, 'level'); else if (UI.cur !== 'fin') UI.toast(`Уровень ${l}, ${rankOf(l)}: +${crw(pay)}`); },
  die() { Snd.whoosh(.9); G.dead = .5; }, plunge() { Snd.splash(1.4); splash(P.x, .2, P.z, 70, 2.4, 0, 0); },
  respawn(c) { Cam.snap(c.yaw); Post.cut = true; if (player) { player.sp.px = player.sp.hx = 0; updateCharacter(player, P, .016, 1); for (const s of player.strips) s.reset(player); trails.reset(player); } if (Probe.b) Probe.start(V3(P.x, P.y, P.z)); },
  finish() { RUN.splits[CPS.length] = RUN.t; endRun(); }
});
function zap(x, y, z, n) { Snd.zap(); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), e = rnd(-1, 1), v = rnd(3, 9); puff({ x, y, z, vx: Math.cos(a) * v, vy: e * v * .6, vz: Math.sin(a) * v, L: rnd(.08, .24), s: rnd(.03, .09), k: 1, r: 1.4, gr: 3.6, b: 5, a: 1, drag: 6 }); } }

/* --- кадр --- */
function frameTick(now) {
  requestAnimationFrame(frameTick); const raw = clamp(now - G.last, 1, 400); G.last = now; if (G.hold || document.hidden) return; Post.adapt(raw); const dt = Math.min(raw / 1000, .05); tickFrame(dt); draw(dt);
}
function contacts(dt) { // подкат и бег по стене оставляют след
  if (P.st === 'slide') { const [x, y, z] = feet(), n = dt * 60; if (puddleAt(x, y, z)) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); for (const k of [-1, 1]) if (Math.random() < n) { splash(x + c * k * .28, y, z - s * k * .28, 5, 1, P.vx * .6 + c * k * 9, P.vz * .6 - s * k * 9); } if ((G.rt = (G.rt || 0) - dt) < 0) { G.rt = .07; ripple(x, y, z, 1.1); } if (Math.random() < dt * 9) Snd.splash(.5); } else { if (Math.random() < .8 * n) dust(x, y, z, 1, .8, P.vx, P.vz); if (P.gcol && P.gcol.surf === 'm') sparks(x, y, z, 2, P.vx, P.vz); else if (Math.random() < .35 * n) sparks(x, y, z, 1, P.vx, P.vz); } }
  if (P.st === 'wall' && Math.random() < 30 * dt) dust(P.x - P.wn[0] * .3, P.y + .1, P.z - P.wn[1] * .3, 1, .5, P.vx, P.vz);
}
function tickFrame(dt) {
  const M_ = G.mode; if (M_ !== 'pause') U.time.value += dt; RU.time.value = U.time.value;
  if (M_ === 'studio') { Studio.tick(dt); Snd.tick(dt, 0, 0); return; }
  if (M_ === 'play' || M_ === 'finish' || M_ === 'fly') {
    if (M_ === 'play') readInput(dt); else { I.mx = I.my = 0; I.sprint = I.jump = false; } G.acc += dt; let n = 0; while (G.acc >= DT && n++ < 8) { runStep(); Ghost.sample(); G.acc -= DT; } if (n >= 8) G.acc = 0; const al = G.acc / DT;
    if (G.dead > 0) { G.dead -= dt; $('fade').style.opacity = sat(1 - G.dead / .36); if (G.dead <= 0) { respawn(); G.fade = 1; } } else if (G.fade > 0) { G.fade -= dt * 3.4; $('fade').style.opacity = sat(G.fade); }
    if (P.alive) contacts(dt); Tasks.speed(RUN.on ? hspd() * 3.6 : 0); updateCharacter(player, P, dt, al); if (M_ === 'finish') { Cam.yaw += dt * .3; Cam.idle = 0; } Cam.update(dt, al, player); Ghost.tick(dt);
    if (M_ === 'fly') { // дуга от парапета за спину бегуна
      G.fly += dt / 1.35; const u = sat(G.fly), e = u * u * u * (u * (u * 6 - 15) + 10), f = G.f0, s = Math.sin(u * PI); _a.copy(camera.position); _q.copy(camera.quaternion); const fv = camera.fov; camera.position.lerpVectors(f.p, _a, e); camera.position.y += s * .7; camera.quaternion.slerpQuaternions(f.q, _q, e); camera.fov = lerp(f.f, fv, e); camera.updateProjectionMatrix(); if (u >= 1) { G.mode = 'play'; clearKeys(); Hud.section(CPS[0].name); }
    }
    showRunner(player, !Cam.hid || M_ === 'fly'); Hud.tick(dt);
  } else if (M_ === 'menu') { G.mt += dt; updateCharacter(player, P, dt, 1); showRunner(player, true); Cam.menu(G.mt); }
  if (M_ !== 'pause') { const sp = Math.hypot(P.vx, P.vy * .6, P.vz); stepPadsIdle(dt); updateLive(dt); PT.tick(dt); trails.tick(player, P, dt, camera.position); Wind.tick(M_ === 'menu' ? 0 : sp, camera.position); Blob.tick(player.J.root.position.x, player.J.root.position.y, player.J.root.position.z, P.st === 'air'); RU.wind.value = lerp(RU.wind.value, sat(sp / 20), damp(5, dt)); }
  Snd.tick(dt, Math.hypot(P.vx, P.vy * .8, P.vz), M_ === 'pause' ? -1 : M_ === 'menu' ? 0 : 1);
}
const stepPadsIdle = () => { };
function draw(dt = .016) {
  if (G.mode === 'studio') { Studio.draw(dt); return; }
  const m = G.mode === 'menu', c = camera.position, pause = G.mode === 'pause'; camera.updateMatrixWorld(); sky.position.copy(c); canal.position.set(Math.round(c.x / 50) * 50, 0, Math.round(c.z / 50) * 50); camera.getWorldDirection(_a); const f = m ? 24 : 10; placeSun((m ? c.x : P.x) + _a.x * f, (m ? c.y - 5 : P.y) - 2, (m ? c.z : P.z) + _a.z * f); cullDetail();
  if (!pause) { if (Q.refl) Probe.tick(_b.set(P.x, P.y - (m ? 1 : 0), P.z)); Mirror.render(P.x, P.y, P.z); }
  Post.render(scene, camera, dt, m || pause || G.mode === 'fly' ? 0 : sstep(13, 24, Math.hypot(P.vx, P.vy * .6, P.vz)) + Cam.kick * .4);
}
/* мелкие детали дальше 95 м не рисуются: их размер меньше пикселя */
/* Мелочь гаснет там, где её уже скрыла дымка: чем слабее устройство, тем ближе граница */
const FAR_R = { ao: 90, decal: 110, lamp: 170, wood: 190, metal: 190, leaf: 210, neon: 220, hot: 220, steel: 230, beacon: 260 };
let DETAIL = []; function cullDetail() { const c = camera.position, k = Post.lvl > 4 ? .62 : Post.lvl > 2 ? .8 : 1; for (const m of DETAIL) { const s = m.geometry.boundingSphere, r = m.userData.r * k + s.radius, x = s.center.x - c.x, y = s.center.y - c.y, z = s.center.z - c.z; m.visible = x * x + y * y + z * z < r * r; } }

async function boot() {
  await progress(.08, 'Загружаю профиль'); Prof.load(); for (const k of ['fps', 'left', 'btn', 'mute']) applySet(k); if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('900 60px "Sofia Sans Extra Condensed"', 'КАРНИЗ'), document.fonts.load('italic 900 60px "Sofia Sans Extra Condensed"', 'КАРНИЗ AZ')]).catch(() => 0), new Promise(r => setTimeout(r, 1800))]);
  resized(true); await progress(.12, 'Рисую текстуры'); buildNoise(); buildTextures(); await progress(.36, 'Крашу вывески'); buildSigns(); buildDecals(); buildWaterNormals(); await progress(.46, 'Строю крыши'); buildCourse(); await progress(.56, 'Строю город'); buildCity(); buildScreens(); buildGrid(); { const n = scene.children.length; SB.build(scene); for (const m of scene.children.slice(n)) if (FAR_R[m.material.name]) { m.userData.r = FAR_R[m.material.name]; DETAIL.push(m); } } await progress(.66, 'Собираю кварталы'); FB.build(scene, { cast: false }); { const n = scene.children.length; DB.build(scene, {}); for (const m of scene.children.slice(n)) { m.layers.set(2); m.userData.r = 95; DETAIL.push(m); } for (const m of DETAIL) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); } }
  buildLights(); sky = makeSky(60); scene.add(sky); canal = makeCanal(); scene.add(canal); puddles = makePuddles(); scene.add(puddles); await progress(.76, 'Ловлю солнце'); buildEnvironment(); camera.layers.enable(1); camera.layers.enable(2);
  await progress(.80, 'Одеваю бегуна'); buildRunnerMats(); PT = new Particles(TOUCH ? 380 : 620, scene); Wind.build(); Blob.build(); buildGates(); gateOn(false); buildLive(); dressPlayer(); scene.updateMatrixWorld(true); findSpot(); bindTouch(); UI.bind(); if (TOUCH) $('touch').hidden = false; Ghost.load();
  Post.init(); Post.lvl = Post.start(); respawn(true); toSpot(); await progress(.86, 'Настраиваю отражения'); Probe.init(); placeSun(0, 40, 0); Studio.build(); Post.apply(); Probe.full(V3(SPOT.x, SPOT.y - 1, SPOT.z));
  await progress(.95, 'Прогреваю шейдеры'); updateCharacter(player, P, .016, 1); for (const s of player.strips) s.reset(player); G.mode = 'menu'; Cam.menu(G.mt); draw(); VIEW.on.push(() => { clearKeys(); Post.size(); if (UI.cur === 'shop') Post.cut = true; }); watchSize(); G.ready = true; await progress(1, '');
  UI.sync(); $('bStart').disabled = false; UI.show('menu'); $('ld').classList.add('off'); setTimeout(() => { $('ld').hidden = true; }, 600); if (Prof.note) UI.toast(Prof.note); Prof.subs.push(() => { if (UI.cur) UI.sync(); });
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); Prof.save(); $('err').hidden = false; $('err').firstElementChild.textContent = 'Видеокарта сбросила изображение. Прогресс сохранён, обнови страницу.'; });
  if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]') && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => 0);
  G.last = performance.now(); requestAnimationFrame(frameTick);
}
/* Место на парапете первой крыши: бегун смотрит на залив и солнце */
function findSpot() { const A = frame(0, 0, 0), p = A.pt(10.9, -4); let col = null; for (const b of COL) if (p[0] > b.x0 - .4 && p[0] < b.x1 + .4 && p[1] > b.z0 && p[1] < b.z1 && Math.abs(b.y1 - 40.95) < .02) col = b; const x = col ? (col.x0 + col.x1) / 2 : p[0]; Object.assign(SPOT, { x, y: col ? col.y1 : 40, z: p[1], yaw: 1.05, col, hop: [-3.4, -.5], cam: .2 }); Cam.spot = { x, y: SPOT.y, z: p[1], a0: -1.0 }; }
if (DEV) window.K = { THREE, Inp, scene, camera, renderer, P, I, W, RUN, G, Cam, CPS, COL, PUD, Post, Probe, Mirror, Q, FIN: () => FIN, step, runStep, respawn, progressCheck, tickFrame, draw, startGame, toMenu, pauseGame, resumeGame, frame, FX, T_, near, gather, RECTS, sunMesh: () => sun, M, Prof, Tasks, Eco, TASKS, DAILY, ITEMS, ITEM_IDS, CHARS, CHAR_IDS, UI, Studio, Ghost, Hud, U, RUNNERS, createRunner, disposeCharacter, updateCharacter, applyEquipment, player: () => player, dressPlayer, Snd, fmt, fmt2, SPOT, HSPOTS, BARS, BOUNCERS, puddleAt, levelOf, backToCp, actor, DETAIL: () => DETAIL, LS };
boot().catch(e => { console.error(e.stack || e); $('err').hidden = false; $('err').firstElementChild.textContent = 'Ошибка запуска: ' + e.message; });
