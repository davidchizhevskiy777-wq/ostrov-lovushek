
/* ---------- 22. Экраны: меню, магазин, задания, рекорды, настройки, пауза, результаты ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`, crw = n => `${n} ${plural(n, 'кредит', 'кредита', 'кредитов')}`;
const SCR = { menu: 'scMenu', shop: 'scShop', tasks: 'scTasks', rec: 'scRec', set: 'scSet', pause: 'scPause', fin: 'scFin' };
const UI = {
  cur: '', stack: [], tab: 'shop', cat: 'scarf', sel: null, shown: 0, busy: false,
  show(n) { for (const k in SCR) $(SCR[k]).classList.toggle('on', k === n); this.cur = n || ''; },
  /* переход: экран запоминает, откуда пришли (меню, пауза или результаты) */
  go(n) {
    if (!G.ready || this.busy) return; Snd.init(); Snd.ui(); if (n === 'play') { startGame(true); return; } if (n === 'team' || n === 'shop') { this.tab = n; this.openShop(); return; }
    this.stack.push(this.cur); this.render(n); this.show(n); this.focus(n);
  },
  back() {
    if (this.busy) return; if (!$('dlg').hidden) { $('dlgN').click(); return; } if (this.cur === 'pause') { resumeGame(); return; } if (!this.stack.length) return; Snd.init(); Snd.ui(1); const n = this.stack.pop(); if (this.cur === 'set') Prof.save(); if (this.cur === 'shop') { this.closeShop(n); return; } this.render(n); this.show(n); this.focus(n);
  },
  focus(n) { const e = $(SCR[n]).querySelector('.go,[data-back]'); if (e && !TOUCH) e.focus({ preventScroll: true }); },
  render(n) { this.sync(); if (n === 'tasks') this.tasks(); else if (n === 'rec') this.recs(); else if (n === 'set') this.sets(); else if (n === 'pause') this.pause(); },
  /* затемнение на долю секунды прячет смену сцены */
  wipe(fn) { this.busy = true; const f = $('fade'); f.style.transition = 'opacity .16s'; f.style.opacity = 1; setTimeout(() => { fn(); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity .32s'; f.style.opacity = 0; this.busy = false; setTimeout(() => { f.style.transition = ''; }, 340); })); }, 170); },
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2600); },
  mute() { Snd.init(); const s = Prof.d.set; s.mute = !s.mute; Snd.vol(); document.body.classList.toggle('muted', s.mute); Prof.save(); if (!s.mute) Snd.ui(); if (this.cur === 'set') this.sets(); },
  /* общие показатели на всех экранах */
  sync() {
    const d = Prof.d, L = levelOf(d.xp); for (const e of document.querySelectorAll('[data-cr]')) this.count(e, d.credits); for (const e of document.querySelectorAll('[data-lv]')) e.textContent = L.l; for (const e of document.querySelectorAll('[data-rank]')) e.textContent = rankOf(L.l); for (const e of document.querySelectorAll('[data-xp]')) e.style.transform = `scaleX(${L.k})`; for (const e of document.querySelectorAll('[data-xpt]')) e.textContent = L.l >= LVMAX ? 'максимум' : `${num(L.x)} / ${num(L.need)} XP`;
    const r = Tasks.ready(), b = document.querySelector('[data-ready]'); b.hidden = !r; b.textContent = r; document.querySelector('[data-best]').innerHTML = d.rec.best > 0 ? `Лучшее время <b>${fmt(d.rec.best)}</b>` : 'Трасса ещё не пройдена'; document.body.classList.toggle('muted', d.set.mute);
  },
  count(e, v) { const from = +(e.dataset.v ?? v); e.dataset.v = v; cancelAnimationFrame(e._r); if (from === v || REDUCED || !e.offsetParent) { e.textContent = num(v); return; } const t0 = performance.now(), f = t => { const k = sat((t - t0) / 500); e.textContent = num(lerp(from, v, 1 - (1 - k) ** 3)); if (k < 1) e._r = requestAnimationFrame(f); }; e._r = requestAnimationFrame(f); },
  /* ===== Магазин ===== */
  openShop() { const from = this.cur; this.wipe(() => { this.stack.push(from); G.base = G.mode; G.mode = 'studio'; Studio.open(); this.sel = null; this.show('shop'); this.sync(); this.setTab(this.tab); $('sRun').setAttribute('aria-pressed', 'false'); Studio.run = false; if (Mirror.on) U.plK.value = 0; }); },
  closeShop(n) { this.wipe(() => { Studio.close(); G.mode = G.base; Post.cut = true; dressPlayer(); this.render(n); this.show(n); this.focus(n); }); },
  setTab(t) { this.tab = t; $('tTeam').setAttribute('aria-selected', t === 'team'); $('tShop').setAttribute('aria-selected', t === 'shop'); $('cats').hidden = t === 'team'; if (t === 'team') { this.sel = Prof.d.char; Studio.look(Prof.d.char, Prof.d.gear); Studio.frame('all'); } else { const g = Prof.d.gear, a = this.items(); this.sel = a.includes(g[this.cat]) ? g[this.cat] : a[0] || null; Studio.look(Prof.d.char, g); Studio.frame(this.cat === 'own' ? 'all' : this.cat); } this.cats(); this.list(); this.info(); $('list').scrollTop = 0; },
  items() { return this.cat === 'own' ? ITEM_IDS.filter(i => Prof.owns('item', i)) : ITEM_IDS.filter(i => ITEMS[i].slot === this.cat); },
  cats() { $('cats').innerHTML = [...SLOTS.map(s => [s, SLOT_N[s]]), ['own', 'Инвентарь']].map(([k, n]) => `<button role="tab" data-cat="${k}" aria-selected="${k === this.cat}">${n}</button>`).join(''); },
  setCat(k) { this.cat = k; this.setTab('shop'); },
  list() {
    const ch = this.tab === 'team', ids = ch ? CHAR_IDS : this.items(), d = Prof.d, L = $('list');
    if (!ids.length) { L.innerHTML = '<p>Здесь появятся купленные вещи. Кредиты приносят чекпоинты, финиш и задания.</p>'; return; }
    L.innerHTML = ids.map(id => { const q = ch ? CHARS[id] : ITEMS[id], own = Prof.owns(ch ? 'char' : 'item', id), on = ch ? d.char === id : d.gear[q.slot] === id; return `<button data-id="${id}" aria-current="${id === this.sel}"><span class="th" data-th="${id}"></span><span><b>${esc(q.n)}</b>${ch || this.cat === 'own' ? `<small>${esc(ch ? q.tag : SLOT_N[q.slot])}</small>` : ''}</span>${own ? `<span class="pr own">${on ? (ch ? 'Выбран' : 'Надето') : 'Куплено'}</span>` : `<span class="pr">${ic('cr')}${q.price}</span>`}</button>`; }).join('');
    for (const e of L.querySelectorAll('[data-th]')) { const id = e.dataset.th, put = c => { if (e.isConnected) { const k = cv(c.width, c.height); k.getContext('2d').drawImage(c, 0, 0); e.replaceChildren(k); } }; Studio.thumb(id, put); }
  },
  info() {
    const E = $('info'), id = this.sel, d = Prof.d, ch = this.tab === 'team'; if (!id) { E.innerHTML = ''; return; } const q = ch ? CHARS[id] : ITEMS[id], own = Prof.owns(ch ? 'char' : 'item', id), miss = Math.max(0, q.price - d.credits), on = ch ? d.char === id : d.gear[q.slot] === id, tried = ch ? Studio.char === id : Studio.gear[q.slot] === id;
    const st = own ? (on ? (ch ? 'Выбран' : 'Надето') : 'Куплено') : q.price ? `Цена: ${crw(q.price)}` : 'Бесплатно', main = own ? (on ? `<button class="gb done" disabled><span>${ch ? 'Выбран' : 'Надето'}</span></button>` : `<button class="gb hot" data-act="equip"><span>${ch ? 'Выбрать' : 'Надеть'}</span></button>`) : miss ? `<button class="gb poor" data-act="buy" aria-disabled="true"><span>Не хватает ${miss}</span></button>` : `<button class="gb hot" data-act="buy"><span>Купить за ${q.price}</span></button>`;
    const sub = ch ? '' : own && on ? '<button class="gb" data-act="off"><span>Снять</span></button>' : tried ? '<button class="gb" data-act="untry"><span>Убрать с модели</span></button>' : '<button class="gb" data-act="try"><span>Примерить</span></button>';
    E.innerHTML = `<span class="cat">${esc(ch ? q.tag : SLOT_N[q.slot])} · ${st}</span><h3>${esc(q.n)}</h3><p>${esc(q.d)}</p><span class="bal">На счету ${crw(d.credits)}</span><div class="btns">${main}${sub}</div>`;
  },
  pick(id) { Snd.ui(); this.sel = id; const ch = this.tab === 'team'; if (ch) { Studio.look(id, Prof.d.gear); Studio.frame('all'); } else Studio.frame(ITEMS[id].slot); for (const b of $('list').querySelectorAll('[data-id]')) b.setAttribute('aria-current', b.dataset.id === id); this.info(); },
  act(a) {
    const id = this.sel, ch = this.tab === 'team', d = Prof.d; if (!id) return; const slot = ch ? null : ITEMS[id].slot;
    if (a === 'try') { Snd.ui(); Studio.gear[slot] = id; Studio.look(Studio.char, Studio.gear); if (slot === 'fx' && !Studio.run) this.toggleRun(true); }
    else if (a === 'untry') { Snd.ui(1); Studio.gear[slot] = d.gear[slot] === id ? null : d.gear[slot]; Studio.look(Studio.char, Studio.gear); }
    else if (a === 'off') { Snd.ui(1); Prof.unequip(slot); Studio.gear[slot] = null; Studio.look(Studio.char, Studio.gear); }
    else if (a === 'equip') { Snd.grab(); if (ch) Prof.selectChar(id); else { Prof.equip(id); Studio.gear[slot] = id; } Studio.look(d.char, Studio.gear); }
    else if (a === 'buy') {
      const r = Prof.buy(ch ? 'char' : 'item', id), q = ch ? CHARS[id] : ITEMS[id];
      if (r === 'ok') { if (ch) { Snd.unlock(); Studio.spin = 7; } else { Snd.buy(); Studio.gear[slot] = id; Studio.look(Studio.char, Studio.gear); } this.toast(ch ? `${q.n} теперь в команде` : `${q.n}: куплено`); }
      else if (r === 'poor') { Snd.ui(2); this.toast(`Не хватает ${crw(q.price - d.credits)}. Их приносят чекпоинты, финиш и задания`); return; } else return;
    }
    this.sync(); this.list(); this.info();
  },
  toggleRun(on) { Studio.run = on ?? !Studio.run; $('sRun').setAttribute('aria-pressed', Studio.run); if (Studio.run) Studio.frame(Studio.foc === 'fx' ? 'fx' : 'all'); },
  /* ===== Задания ===== */
  tasks() {
    const d = Prof.d, L = levelOf(d.xp), row = (t, p, done, got, pay, xp, day) => `<div class="tk${done ? ' ok' : ''}${got ? ' got' : ''}"><b>${esc(t.n)}</b><div class="act">${got ? '<span class="gt">Получено</span>' : done ? `<button class="gb hot" data-claim="${t.id}" ${day ? 'data-day="1"' : ''}><span>Забрать ${pay}</span></button>` : `<span class="rw">${ic('cr')}${pay} · ${xp} XP</span><div class="n">${t.max > 1 ? `${num(p)} / ${t.max}${t.unit ? ' ' + t.unit : ''}` : 'не выполнено'}</div>`}</div><p>${esc(t.d)}</p><div class="pb"><i style="transform:scaleX(${sat(p / t.max)})"></i></div></div>`;
    const day = Tasks.today().map(t => row(t, d.day.p[t.id] || 0, (d.day.p[t.id] || 0) >= t.max, d.day.got.includes(t.id), DAY_PAY, DAY_XP, 1)).join(''), all = TASKS.map(t => { const s = d.tasks[t.id] || { p: 0 }; return row(t, s.done ? t.max : Math.max(0, s.p), s.done, s.got, t.pay, t.xp); }).join(''), done = TASKS.filter(t => d.tasks[t.id] && d.tasks[t.id].done).length;
    $('tasks').innerHTML = `<div class="lvrow"><b>${L.l}</b><span>${rankOf(L.l)}</span><span>${L.l >= LVMAX ? 'максимум' : `${num(L.x)} / ${num(L.need)} XP`}</span><i class="xp"><i style="transform:scaleX(${L.k})"></i></i><small>${L.l >= LVMAX ? 'Все уровни открыты' : `За уровень ${L.l + 1}: ${crw(levelPay(L.l + 1))}`}</small></div><h3>На сегодня<small>обновятся завтра</small></h3><div class="tl">${day}</div><h3>Испытания<small>${done} из ${TASKS.length}</small></h3><div class="tl">${all}</div>`;
  },
  claim(b) { const day = b.dataset.day, n = day ? Tasks.claimDay(b.dataset.claim) : Tasks.claim(b.dataset.claim); if (!n) return; Snd.buy(); this.toast(`+${crw(n)}`); const y = $('tasks').scrollTop; this.sync(); this.tasks(); $('tasks').scrollTop = y; },
  /* ===== Рекорды ===== */
  recs() {
    const r = Prof.d.rec, E = $('recs'); const N = [[r.best > 0 ? fmt(r.best) : '—', 'лучшее время'], [num(r.runs), plural(r.runs, 'завершённый забег', 'завершённых забега', 'завершённых забегов')], [r.combo > 0 ? '×' + r.combo : '—', 'лучшее комбо'], [r.vmax > 0 ? Math.round(r.vmax * 3.6) : '—', 'км/ч, максимум'], [num(r.score), 'лучший счёт за забег'], [num(r.tricks), plural(r.tricks, 'трюк', 'трюка', 'трюков') + ' всего'], [num(r.clean), 'чистых забегов']];
    let t = ''; if (r.best > 0) { const has = r.splits.length === CPS.length + 1, last = r.last && r.last.length === CPS.length + 1 ? r.last : null, S = (a, i) => a[i] - a[i - 1], f2 = v => fmt2(v), rows = []; for (let i = 1; i <= CPS.length; i++) { const a = has ? S(r.splits, i) : null, l = last ? S(last, i) : null, g = r.seg[i], dd = a !== null && l !== null ? l - a : null; rows.push(`<tr><td>${CPS[i - 1].name}</td><td>${a === null ? '—' : f2(a)}</td><td>${l === null ? '—' : f2(l)}</td><td class="${dd === null ? '' : dd <= 0 ? 'up' : 'dn'}">${dd === null ? '—' : fmtDelta(dd).replace(' с', '')}</td><td>${g > 0 ? f2(g) : '—'}</td></tr>`); }
      const dd = has && last ? last[CPS.length] - r.best : null; rows.push(`<tr><td>Вся трасса</td><td>${fmt2(r.best)}</td><td>${last ? fmt2(last[CPS.length]) : '—'}</td><td class="${dd !== null && dd > 0 ? 'dn' : 'up'}">${dd === null ? '—' : fmtDelta(dd).replace(' с', '')}</td><td>${r.seg.length === CPS.length + 1 ? fmt2(r.seg.slice(1).reduce((a, b) => a + b, 0)) : '—'}</td></tr>`);
      t = `<h3>По участкам</h3><table class="sg"><thead><tr><th>Участок</th><th>Рекордный забег</th><th>Последний</th><th>Разница</th><th>Лучший отрезок</th></tr></thead><tbody>${rows.join('')}</tbody></table>`; } else t = '<p class="empty">Время по участкам появится после первого финиша.</p>';
    E.innerHTML = `<div class="rn">${N.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>${t}`;
  },
  /* ===== Настройки: меняются сразу и сразу сохраняются ===== */
  sets() {
    const s = Prof.d.set, sw = (k, n) => `<button class="sw" role="switch" data-sw="${k}" aria-checked="${!!s[k]}"><span>${n}</span><i></i></button>`, sl = (k, n, a, b, st, f = v => Math.round(v * 100) + '%') => `<div class="sw"><label for="r_${k}">${n}</label><input type="range" id="r_${k}" data-sl="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"><output>${f(s[k])}</output></div>`;
    const gfx = [['fast', 'Быстро'], ['auto', 'Авто'], ['high', 'Качество']], y = $('sets').scrollTop;
    $('sets').innerHTML = `<div class="sgp"><section><h3>Графика</h3><div class="seg">${gfx.map(([k, n]) => `<button data-gfx="${k}" aria-pressed="${s.gfx === k}">${n}</button>`).join('')}</div><p>Авто следит за частотой кадров: сначала отключает эффекты, потом снижает чёткость. Сейчас: ${Post.levels.length ? Post.levels[Post.lvl].n : ''}.</p>${sw('shadow', 'Тени')}${sw('refl', 'Отражения')}${sw('rays', 'Солнечные лучи')}${sw('bloom', 'Свечение (Bloom)')}${sl('blur', 'Размытие движения', 0, 1, .1)}${sw('fps', 'Показывать FPS')}</section>
<section><h3>Управление</h3>${sl('sens', 'Чувствительность камеры', .3, 2.5, .1, v => '×' + (+v).toFixed(1))}${sw('invY', 'Инверсия по вертикали')}${sw('autoSprint', 'Автоспринт')}${TOUCH ? sw('left', 'Леворукий режим') + sl('btn', 'Размер кнопок', .8, 1.4, .1) + sl('btnA', 'Непрозрачность кнопок', .3, 1, .05) : ''}</section>
<section><h3>Камера</h3>${sw('dynFov', 'Динамический FOV')}${sl('shake', 'Тряска', 0, 1, .1)}${sw('align', 'Автовыравнивание')}</section>
<section><h3>Звук</h3>${sl('vol', 'Общая громкость', 0, 1, .05)}${sl('vEnv', 'Окружение', 0, 1, .05)}${sl('vChar', 'Действия персонажа', 0, 1, .05)}${sl('vUi', 'Интерфейс', 0, 1, .05)}${sw('mute', 'Без звука')}</section>
<section><h3>Игра</h3>${sw('hints', 'Подсказки')}${sw('hud', 'Показывать HUD')}${sw('ghost', 'Призрак лучшего забега')}${INSTALL.tip()}<button class="gb" data-act="hints"><span>Показать подсказки заново</span></button><button class="gb" data-act="reset"><span>Сбросить прогресс</span></button></section></div>`; $('sets').scrollTop = y;
  },
  setVal(k, v) { const s = Prof.d.set; s[k] = v; applySet(k); Prof.save(); },
  ask(t, p, y, fn) { $('dlgT').textContent = t; $('dlgP').textContent = p; $('dlgY').textContent = y; $('dlg').hidden = false; $('dlgN').focus(); $('dlgN').onclick = () => { $('dlg').hidden = true; Snd.ui(1); }; $('dlgY').onclick = () => { $('dlg').hidden = true; fn(); }; },
  pause() { $('pSub').textContent = `${CPS[RUN.cp].name}, ${fmt(RUN.t)}`; $('pKeys').innerHTML = TOUCH ? '<b>Левый палец</b> бег<br><b>Правый палец</b> камера<br><b>Прыжок</b> прыжок и отскок от стены<br><b>Подкат</b> подкат, перекат, срыв вниз<br><b>Рывок</b> рывок на земле и в воздухе' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> бег, <kbd>Shift</kbd> спринт и рывок<br><kbd>Пробел</kbd> прыжок, отскок от стены<br><kbd>C</kbd> или <kbd>Ctrl</kbd> подкат, перекат, срыв вниз<br><kbd>Q</kbd><kbd>E</kbd> камера без мыши<br><kbd>R</kbd> на чекпоинт, <kbd>M</kbd> звук, <kbd>P</kbd> пауза'; },
  /* ===== Результаты ===== */
  finish(r) {
    const L = levelOf(Prof.d.xp), up = L.l > r.lvl0, d = r.prev.best > 0 ? RUN.t - r.prev.best : null, S = [['×' + Math.max(RUN.best, 1), 'лучшее комбо'], [Math.round(RUN.vmax * 3.6), 'км/ч, максимум'], [RUN.tricks, plural(RUN.tricks, 'трюк', 'трюка', 'трюков')], [RUN.falls, plural(RUN.falls, 'срыв', 'срыва', 'срывов')], [num(P.score), 'счёт'], [r.kinds, plural(r.kinds, 'вид трюков', 'вида трюков', 'видов трюков')]], rd = Tasks.ready(); let lp = 0; for (let l = r.lvl0 + 1; l <= L.l; l++) lp += levelPay(l);
    $('fin').innerHTML = `<div><h2 class="${r.better ? 'rec' : ''}">${r.better ? 'Новый рекорд' : r.rec ? 'Первый финиш' : 'Финиш'}</h2><div class="ft">${fmt2(RUN.t)}</div>${d === null ? '' : `<div class="fd ${d <= 0 ? 'up' : 'dn'}">${fmtDelta(d)}<small>к прежнему рекорду ${fmt2(r.prev.best)}</small></div>`}<div class="fs">${S.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div></div>
<div class="fr">${r.rows.map(([a, b, c]) => `<div class="rw${c ? '' : ' z'}">${a}${b ? `<span>${b}</span>` : ''}<b>${c ? '+' + c : '0'}</b></div>`).join('')}<div class="rw sum">Заработано за забег<b>${ic('cr')}${r.credits}</b></div><div class="lvrow"><b>${L.l}</b><span>${up ? 'Новый уровень!' + (lp ? ` +${crw(lp)}` : '') : rankOf(L.l)}</span><span>+${num(r.xp)} XP</span><i class="xp"><i data-fx style="transform:scaleX(${up ? 0 : sat(L.k - r.xp / L.need)})"></i></i>${rd ? `<small>${plural(rd, 'Готова', 'Готовы', 'Готовы')} ${rd} ${plural(rd, 'награда', 'награды', 'наград')} в заданиях</small>` : ''}</div></div>`;
    [...$('fin').querySelectorAll('.fr>*')].forEach((e, i) => { e.style.animationDelay = i * .11 + 's'; }); setTimeout(() => { const e = $('fin').querySelector('[data-fx]'); if (e) e.style.transform = `scaleX(${L.k})`; }, 900); this.stack = []; this.sync(); this.show('fin'); this.focus('fin');
  },
  bind() {
    $('app').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const D = b.dataset;
      if (D.go) this.go(D.go); else if ('back' in D) this.back(); else if (D.tab) { if (this.tab !== D.tab) { Snd.ui(); this.setTab(D.tab); } } else if (D.cat) { Snd.ui(); this.setCat(D.cat); } else if (D.id) this.pick(D.id); else if (D.claim) this.claim(b);
      else if (D.sw) { Snd.init(); this.setVal(D.sw, !Prof.d.set[D.sw]); b.setAttribute('aria-checked', Prof.d.set[D.sw]); Snd.ui(); } else if (D.gfx) { Snd.ui(); this.setVal('gfx', D.gfx); this.sets(); }
      else if (D.act === 'reset') this.ask('Сбросить прогресс?', 'Кредиты, персонажи, вещи, задания и рекорды будут удалены без возможности вернуть. Настройки останутся.', 'Сбросить', () => { Prof.reset(); Ghost.data = null; Ghost.free(); dressPlayer(); this.sync(); this.sets(); this.toast('Прогресс сброшен'); });
      else if (D.act === 'install') { if (INSTALL.ev) { INSTALL.ev.prompt(); INSTALL.ev = null; this.sets(); } }
      else if (D.act === 'hints') { Prof.d.hints = {}; Prof.save(); Snd.ui(); this.toast('Подсказки появятся снова'); } else if (D.act) this.act(D.act);
    });
    $('sets').addEventListener('input', e => { const k = e.target.dataset.sl; if (!k) return; const v = +e.target.value; this.setVal(k, v); e.target.nextElementSibling.textContent = k === 'sens' ? '×' + v.toFixed(1) : Math.round(v * 100) + '%'; });
    $('sets').addEventListener('change', e => { if (e.target.dataset.sl) Snd.ui(); });
    const on = (i, f) => { $(i).onclick = f; }; on('bResume', () => resumeGame()); on('bCp', () => { resumeGame(); backToCp(); }); on('bNew', () => { Snd.ui(); this.wipe(() => startGame()); }); on('bAgain', () => { Snd.ui(); this.wipe(() => startGame()); }); on('bMenu', () => { Snd.ui(1); this.wipe(toMenu); }); on('fMenu', () => { Snd.ui(1); this.wipe(toMenu); });
    on('bPause', () => pauseGame()); on('hudmin', () => pauseGame()); on('bMute', () => this.mute()); on('mMute', () => this.mute()); on('bCpt', () => backToCp()); on('mFull', () => fullscreen());
    on('sRun', () => { Snd.ui(); this.toggleRun(); }); on('sStd', () => { Snd.ui(1); Studio.look(Studio.char, { scarf: null, shoes: null, pack: null, fx: null }); this.info(); }); on('sIn', () => { Studio.tz = clamp(Studio.tz * .82, .38, 1.3); }); on('sOut', () => { Studio.tz = clamp(Studio.tz * 1.2, .38, 1.3); });
    Studio.bind($('stage')); if (!document.fullscreenEnabled || matchMedia('(display-mode:standalone)').matches) $('mFull').hidden = true;
  }
};
const fmt2 = t => { const d = Math.round(t * 100), m = Math.floor(d / 6000), s = (d - m * 6000) / 100; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
/* Установка на домашний экран: Android и настольный Chrome дают кнопку, на iPhone — только подсказка */
const INSTALL = {
  ev: null, ios: /iPhone|iPad|iPod/.test(navigator.userAgent), app: () => matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches || navigator.standalone === true,
  tip() { if (this.app() || !document.querySelector('link[rel=manifest]')) return ''; return this.ev ? '<button class="gb" data-act="install"><span>Установить на экран «Домой»</span></button>' : this.ios ? '<p>Без рамок браузера: «Поделиться» → «На экран „Домой“», потом запускай с иконки.</p>' : ''; }
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL.ev = e; });
async function fullscreen(quiet) { const d = document, e = d.documentElement; try { if (d.fullscreenElement) { if (!quiet) await d.exitFullscreen(); } else if (e.requestFullscreen) { await e.requestFullscreen({ navigationUI: 'hide' }); if (TOUCH && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => 0); if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['KeyW', 'ControlLeft', 'Escape']).catch(() => 0); } } catch (z) { } }
