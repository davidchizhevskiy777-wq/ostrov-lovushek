
/* ---------- 17. Ввод: клавиатура, мышь с запасным режимом, сенсор ---------- */
const canvas = $('c');
const Inp = { locked: false, ever: false, fails: 0, drag: null, k: {}, tx: 0, ty: 0, mv: null, cam: null, btn: new Map() };
const autoSprint = () => Prof.d.set.autoSprint;
function lock() { if (TOUCH || Inp.locked) return; try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(lockFail); setTimeout(() => { if (!Inp.locked && (G.mode === 'play' || G.mode === 'fly')) lockFail(); }, 1400); } catch (e) { lockFail(); } }
let toldLock = false; function lockFail() { if (Inp.locked) return; Inp.fails++; if (!toldLock && !Inp.ever && (G.mode === 'play' || G.mode === 'fly')) { toldLock = true; Hud.note('Камера', 'Веди мышью с зажатой кнопкой или жми Q и E'); } }
const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
document.addEventListener('pointerlockchange', () => { const was = Inp.locked; Inp.locked = document.pointerLockElement === canvas; if (Inp.locked) { Inp.ever = true; Inp.drag = null; } if (was && !Inp.locked && G.mode === 'play' && !RUN.done) pauseGame(); });
document.addEventListener('pointerlockerror', lockFail);
document.addEventListener('mousemove', e => { if (G.mode !== 'play' || TOUCH) return; if (Inp.locked) { const m = v => Math.abs(v) > 350 ? 0 : v; Cam.look(m(e.movementX) * .0021, m(e.movementY) * .0019); } else if (Inp.drag) { Cam.look((e.clientX - Inp.drag[0]) * .0052, (e.clientY - Inp.drag[1]) * .0042); Inp.drag = [e.clientX, e.clientY]; } });
canvas.addEventListener('mousedown', e => { if (G.mode !== 'play' || TOUCH) return; e.preventDefault(); canvas.focus({ preventScroll: true }); if (!Inp.locked) { Inp.drag = [e.clientX, e.clientY]; if (Inp.ever || Inp.fails < 3) lock(); } });
addEventListener('mouseup', () => { Inp.drag = null; }); canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && G.mode !== 'play') { if (e.code === 'Escape') UI.back(); return; }
  if (e.repeat) { if (G.mode === 'play' || G.mode === 'fly') { e.preventDefault(); if (/^(Key[WASDQE]|Shift)/.test(e.code)) Inp.k[e.code] = true; } return; }
  if (G.mode !== 'play' && G.mode !== 'fly') { if (e.code === 'Escape' || e.code === 'KeyP' && G.mode === 'pause') { e.preventDefault(); UI.back(); } else if (e.code === 'Enter' && G.mode === 'menu' && UI.cur === 'menu' && document.activeElement === document.body) UI.go('play'); else if (e.code === 'KeyM') UI.mute(); return; }
  if (!e.metaKey && !e.altKey && !/^F\d/.test(e.code)) e.preventDefault();
  Inp.k[e.code] = true; Hud.keyUsed(e.code); if (G.mode === 'fly') return;
  switch (e.code) {
    case 'Space': I.jP = true; I.jump = true; break;
    case 'KeyC': case 'ControlLeft': case 'ControlRight': I.cP = true; I.crouch = true; break;
    case 'ShiftLeft': case 'ShiftRight': I.dP = true; break;
    case 'KeyR': backToCp(); break;
    case 'KeyM': UI.mute(); break;
    case 'KeyP': case 'Escape': pauseGame(); break;
  }
});
addEventListener('keyup', e => { Inp.k[e.code] = false; if (e.code === 'Space') I.jump = false; if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') I.crouch = !!(Inp.k.KeyC || Inp.k.ControlLeft || Inp.k.ControlRight); });
function clearKeys() { Inp.k = {}; Inp.drag = null; I.jump = I.crouch = I.jP = I.cP = I.dP = false; Inp.tx = Inp.ty = 0; Inp.mv = Inp.cam = null; for (const f of Inp.btn.values()) f(); Inp.btn.clear(); stickHome(); }
function stickHome() { const s = $('stick'); $('nub').style.transform = ''; s.classList.remove('on'); s.style.left = s.style.top = ''; } // джойстик возвращается на место, в том числе после поворота экрана
addEventListener('blur', () => { clearKeys(); if (G.mode === 'play') pauseGame(); });
document.addEventListener('visibilitychange', () => { Snd.sleep(document.hidden); if (document.hidden) { clearKeys(); if (G.mode === 'play') pauseGame(); Prof.save(); } G.last = performance.now(); });
/* Ctrl+W браузер не отдаёт странице, поэтому во время забега просим подтвердить закрытие */
addEventListener('beforeunload', e => { if (G.mode === 'play' && RUN.on && Inp.k.ControlLeft) { e.preventDefault(); e.returnValue = ''; } });
function readInput(dt) {
  const k = Inp.k, on = c => k[c] ? 1 : 0; I.mx = on('KeyD') - on('KeyA') + Inp.tx; I.my = on('KeyW') - on('KeyS') + Inp.ty; const held = !!(k.ShiftLeft || k.ShiftRight), t = Math.hypot(Inp.tx, Inp.ty); I.sprint = t > .1 ? (autoSprint() ? t > .5 : t > .92) : autoSprint() || held;
  const yaw = (on('KeyQ') + on('ArrowLeft')) - (on('KeyE') + on('ArrowRight')), pit = on('ArrowUp') - on('ArrowDown'); if (yaw || pit) Cam.look(-yaw * 2.7 * dt, -pit * 1.5 * dt); I.yaw = Cam.yaw;
}
/* Сенсор: слева джойстик появляется под пальцем, справа свайп вращает камеру. Каждый палец ведётся отдельно,
   с кнопки прыжка камеру тоже можно тянуть */
function bindTouch() {
  if (!TOUCH) return; const stick = $('stick'), nub = $('nub'), hold = (el, id) => { try { el.setPointerCapture(id); } catch (e) { } };
  const moveSide = x => Prof.d.set.left ? x > VIEW.w * .52 : x < VIEW.w * .48;
  canvas.addEventListener('pointerdown', e => { if (G.mode !== 'play' && G.mode !== 'fly') return; e.preventDefault(); if (moveSide(e.clientX) && !Inp.mv) { hold(canvas, e.pointerId); Inp.mv = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); } else if (!Inp.cam) { hold(canvas, e.pointerId); Inp.cam = { id: e.pointerId, x: e.clientX, y: e.clientY }; } });
  const move = e => {
    if (Inp.mv && e.pointerId === Inp.mv.id) { let x = (e.clientX - Inp.mv.x) / 50, y = (e.clientY - Inp.mv.y) / 50; const l = Math.hypot(x, y); if (l > 1.45) { Inp.mv.x = e.clientX - x / l * 72; Inp.mv.y = e.clientY - y / l * 72; } if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; Inp.tx = x; Inp.ty = -y; nub.style.transform = `translate(${(x * 38).toFixed(1)}px,${(y * 38).toFixed(1)}px)`; }
    else if (Inp.cam && e.pointerId === Inp.cam.id) { const k = 390 / Math.min(VIEW.w, VIEW.h); Cam.look((e.clientX - Inp.cam.x) * .0068 * k, (e.clientY - Inp.cam.y) * .005 * k); Inp.cam.x = e.clientX; Inp.cam.y = e.clientY; }
  };
  const up = e => { if (Inp.mv && e.pointerId === Inp.mv.id) { Inp.mv = null; Inp.tx = Inp.ty = 0; stickHome(); } if (Inp.cam && e.pointerId === Inp.cam.id) Inp.cam = null; };
  addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up); canvas.addEventListener('lostpointercapture', up);
  const btn = (id, dn, end) => { const b = $(id), stop = e => { if (!Inp.btn.has(id) || e && b._id !== e.pointerId) return; Inp.btn.delete(id); if (Inp.cam && Inp.cam.id === b._id) Inp.cam = null; b.classList.remove('dn'); if (end) end(); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (G.mode !== 'play' || Inp.btn.has(id)) return; hold(b, e.pointerId); b._id = e.pointerId; Inp.btn.set(id, () => { b.classList.remove('dn'); if (end) end(); }); b.classList.add('dn'); if (!Inp.cam) Inp.cam = { id: e.pointerId, x: e.clientX, y: e.clientY }; dn(); Hud.keyUsed(id); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, stop); b.addEventListener('contextmenu', e => e.preventDefault()); };
  btn('tj', () => { I.jP = I.jump = true; }, () => { I.jump = false; }); btn('ts', () => { I.cP = I.crouch = true; }, () => { I.crouch = false; }); btn('td', () => { I.dP = true; });
  document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if ((G.mode === 'play' || G.mode === 'fly') && e.cancelable) e.preventDefault(); }, { passive: false }); document.addEventListener('dblclick', e => e.preventDefault());
}
