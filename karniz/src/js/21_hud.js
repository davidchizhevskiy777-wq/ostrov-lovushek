
/* ---------- 21. HUD: ничего лишнего, запись в DOM только при изменении ---------- */
const HINTS = { // id: [клавиатура, сенсор]
  move: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> бег, мышь поворачивает взгляд, <kbd>Shift</kbd> спринт', 'Левый палец ведёт бегуна, правый поворачивает камеру'],
  jump: ['<kbd>Пробел</kbd> прыжок. Держи дольше, чтобы лететь дальше', '<b>Прыжок</b>: держи дольше, чтобы лететь дальше'],
  vault: ['Беги прямо на препятствие: перемах сработает сам', 'Беги прямо на препятствие: перемах сработает сам'],
  slide: ['<kbd>C</kbd> подкат под оранжевой балкой', '<b>Подкат</b> под оранжевой балкой'],
  roll: ['Крыша ниже: <kbd>C</kbd> перед самым касанием, и скорость сохранится', 'Крыша ниже: <b>Подкат</b> перед самым касанием, и скорость сохранится'],
  wall: ['Прыгни вдоль билборда: побежишь по стене. <kbd>Пробел</kbd> отскок', 'Прыгни вдоль билборда: побежишь по стене. <b>Прыжок</b> отскок'],
  kick: ['У стены жми <kbd>Пробел</kbd>: отскоки ведут наверх. В конце прохода есть пружина', 'У стены жми <b>Прыжок</b>: отскоки ведут наверх. В конце прохода есть пружина'],
  pad: ['Оранжевый козырёк пружинит. Держи <kbd>Пробел</kbd>, подбросит выше', 'Оранжевый козырёк пружинит. Держи <b>Прыжок</b>, подбросит выше'],
  slam: ['<kbd>C</kbd> в воздухе: резкий срыв вниз', '<b>Подкат</b> в воздухе: резкий срыв вниз'],
  dash: ['<kbd>Shift</kbd> в воздухе: рывок вперёд', '<b>Рывок</b> в воздухе бросает вперёд']
};
const HINT_KEY = { move: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], jump: ['Space', 'tj'], slide: ['KeyC', 'ControlLeft', 'ts'], roll: ['KeyC', 'ControlLeft', 'ts'], slam: ['KeyC', 'ControlLeft', 'ts'], dash: ['ShiftLeft', 'ShiftRight', 'td'], kick: ['Space', 'tj'], wall: ['Space', 'tj'], pad: ['Space', 'tj'] };
const HSPOTS = []; // заполняет трасса: hintAt(T, r, f, высота, радиус, id)
const Hud = {
  c: {}, trickT: 0, noteT: 0, noteQ: [], secT: 0, splT: 0, hint: null, hintT: 0, hq: 0,
  set(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } },
  cls(id, k, on) { const q = id + '.' + k; if (this.c[q] !== on) { this.c[q] = on; $(id).classList.toggle(k, on); } },
  show(on) { this.cls('hud', 'on', on && Prof.d.set.hud); this.cls('touch', 'on', on); this.cls('hudmin', 'on', on && !Prof.d.set.hud); },
  reset() { this.trickT = this.noteT = this.secT = this.splT = 0; this.noteQ.length = 0; for (const i of ['trick', 'note', 'sec', 'split']) $(i).classList.remove('on'); this.hideHint(); this.cp(); this.c.t_ = -1; },
  trick(n, c) { const e = $('trick'); e.firstElementChild.textContent = n; e.lastElementChild.textContent = c > 1 ? `×${c}` : ''; e.classList.toggle('perf', n === 'PERFECT LANDING'); e.classList.add('on'); this.trickT = 1.15; if (e.animate && !REDUCED) e.firstElementChild.animate([{ transform: 'translateX(-26px) scale(1.18)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2,.9,.3,1)' }); },
  /* короткие сообщения идут по очереди: кредиты, задания, уровень */
  note(a, b = '', k = '') { this.noteQ.push([a, b, k]); if (this.noteQ.length > 5) this.noteQ.shift(); if (this.noteT <= 0) this.next(); },
  next() { const q = this.noteQ.shift(), e = $('note'); if (!q) { e.classList.remove('on'); return; } e.className = 'on ' + q[2]; e.firstElementChild.textContent = q[0]; e.lastElementChild.textContent = q[1]; this.noteT = q[1] ? 2.4 : 1.5; if (e.animate && !REDUCED) e.animate([{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' }); },
  section(n) { const e = $('sec'); e.firstElementChild.textContent = n; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); this.secT = 2.0; },
  split(d) { const e = $('split'); if (d === null) { e.classList.remove('on'); return; } e.textContent = fmtDelta(d); e.classList.toggle('ahead', d < 0); e.classList.add('on'); this.splT = 3.2; },
  cp() { this.set('cp', `${RUN.cp} / ${CPS.length - 1}`); },
  /* подсказки: один раз за профиль, перед первым подходящим местом */
  tryHint(id) { const h = Prof.d.hints; if (!Prof.d.set.hints || h[id] || this.hint || !HINTS[id]) return; this.hint = id; this.hintT = 0; const e = $('hint'); e.innerHTML = HINTS[id][TOUCH ? 1 : 0]; e.classList.add('on'); const b = { jump: 'tj', slide: 'ts', roll: 'ts', kick: 'tj', wall: 'tj', pad: 'tj', slam: 'ts', dash: 'td' }[id]; if (TOUCH && b) $(b).classList.add('hint'); },
  hideHint() { if (this.hint) { $('hint').classList.remove('on'); for (const b of ['tj', 'ts', 'td']) $(b).classList.remove('hint'); } this.hint = null; },
  keyUsed(c) { if (this.hint && this.hintT > .8 && (HINT_KEY[this.hint] || []).includes(c)) this.hintT = Math.max(this.hintT, 3.6); },
  hints(dt) {
    if (this.hint) { this.hintT += dt; if (this.hintT > 4.8) { Prof.d.hints[this.hint] = true; this.hideHint(); this.hq = .6; } return; } if ((this.hq -= dt) > 0) return; this.hq = .15;
    if (!Prof.d.set.hints) return; for (const h of HSPOTS) if (!Prof.d.hints[h.id] && Math.abs(P.y - h.y) < 4 && (P.x - h.x) ** 2 + (P.z - h.z) ** 2 < h.r * h.r) { this.tryHint(h.id); return; }
  },
  tick(dt) {
    const t = Math.round(RUN.t * 10); if (t !== this.c.t_) { this.c.t_ = t; $('time').textContent = fmt(RUN.t); } this.set('spd', String(Math.round(hspd() * 3.6)));
    const f = Math.round(P.flow * 200) / 200; if (f !== this.c.f_) { this.c.f_ = f; $('flow').style.transform = `scaleX(${f})`; this.cls('flow', 'max', f > .97); } this.set('combo', P.combo > 1 ? `×${P.combo}` : '');
    if (this.trickT > 0 && (this.trickT -= dt) <= 0) $('trick').classList.remove('on'); if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.next(); if (this.secT > 0 && (this.secT -= dt) <= 0) $('sec').classList.remove('on'); if (this.splT > 0 && (this.splT -= dt) <= 0) $('split').classList.remove('on'); this.hints(dt);
    /* метка следующей точки; если она за кадром — прижата к краю и показывает стрелкой направление */
    const n = RUN.cp + 1 < CPS.length ? CPS[RUN.cp + 1] : FIN; _a.set(n.x, n.y + 2.6, n.z); const d = Math.hypot(n.x - P.x, n.z - P.z); _b.subVectors(_a, camera.position); camera.getWorldDirection(_c); const front = _b.dot(_c) > .1; _a.project(camera); let x = _a.x, y = _a.y; if (!front) { const side_ = Math.sign(_b.x * -_c.z + _b.z * _c.x) || 1; x = side_ * 9; y = 0; } const w = VIEW.w, h = VIEW.h, X = (x * .5 + .5) * w, Yp = (-y * .5 + .5) * h, mx = TOUCH ? 64 : 48, px = clamp(X, mx, w - mx), py = clamp(Yp, Math.min(86, h * .2), h * .72), m = $('mark'), off = Math.abs(X - px) > 2; m.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; const op = d < 9 || G.mode !== 'play' ? 0 : 1; if (op !== this.c.op) { this.c.op = op; m.style.opacity = op; }
    const a = off ? (X < px ? 90 : -90) : 0; if (a !== this.c.ma) { this.c.ma = a; m.firstElementChild.style.transform = `rotate(${a}deg)`; } this.set('markd', Math.round(d) + ' м');
    if (Prof.d.set.fps && (this.ft = (this.ft || 0) - dt) < 0) { this.ft = .5; this.set('fps', `${Math.round(Post.fpsV)} FPS · ${Post.levels[Post.lvl].n}`); }
  }
};
