
/* ---------- 02. Профиль игрока: одно версионное сохранение, проверка при чтении, запасная копия ---------- */
const SAVE_V = 2, KEY_P = 'karniz.profile', KEY_B = 'karniz.profile.bak', KEY_G = 'karniz.ghost';
const LS = { // localStorage может быть запрещён (приватный режим, встроенное окно)
  ok: null,
  test() { if (this.ok === null) try { const k = 'karniz.test'; localStorage.setItem(k, '1'); this.ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) { this.ok = false; } return this.ok; },
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const SET0 = () => ({ gfx: 'auto', shadow: true, refl: true, rays: true, bloom: true, blur: REDUCED ? 0 : .6, fps: false, sens: 1, invY: false, autoSprint: TOUCH, left: false, btn: 1, btnA: .75, dynFov: !REDUCED, shake: REDUCED ? 0 : 1, align: true, vol: .85, vEnv: .8, vChar: 1, vUi: .8, mute: false, hints: true, hud: true, ghost: true });
const SLOTS = ['scarf', 'shoes', 'pack', 'fx'];
const PROF0 = () => ({
  v: SAVE_V, credits: 0, xp: 0, chars: ['iskra'], char: 'iskra', items: [], gear: { scarf: null, shoes: null, pack: null, fx: null },
  tasks: {}, day: { date: '', p: {}, got: [] },
  rec: { best: 0, splits: [], seg: [], last: [], runs: 0, combo: 0, vmax: 0, score: 0, tricks: 0, falls: 0, clean: 0, earned: 0, kinds: {} },
  hints: {}, set: SET0(), lastRun: ''
});
/* XP: до уровня n+1 нужно 120 + 60·(n−1); 25 уровней */
const LVMAX = 25, xpNeed = l => 120 + 60 * (l - 1);
const RANKS = [[1, 'Новичок'], [3, 'Бегун'], [6, 'Трейсер'], [10, 'Высотник'], [15, 'Крышелаз'], [20, 'Мастер потока'], [25, 'Легенда карниза']];
const rankOf = l => RANKS.reduce((a, r) => l >= r[0] ? r[1] : a, '');
function levelOf(xp) { let l = 1, x = xp; while (l < LVMAX && x >= xpNeed(l)) x -= xpNeed(l++); return { l, x: l >= LVMAX ? 1 : x, need: l >= LVMAX ? 1 : xpNeed(l), k: l >= LVMAX ? 1 : x / xpNeed(l) }; }
const levelPay = l => l % 5 === 0 ? 15 : 5;

const Prof = {
  d: PROF0(), temp: false, note: '', subs: [],
  /* Всё, что пришло из хранилища, приводим к ожидаемым типам: лишнее отбрасываем, битое заменяем */
  clean(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    const d = PROF0(), n = (v, lo, hi, z) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : z, list = (a, ok) => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string' && ok(x)))] : [];
    d.credits = Math.floor(n(r.credits, 0, 1e7, 0)); d.xp = Math.floor(n(r.xp, 0, 1e8, 0));
    d.chars = [...new Set(['iskra', ...list(r.chars, x => !!CHARS[x])])]; d.char = d.chars.includes(r.char) ? r.char : 'iskra';
    d.items = list(r.items, x => !!ITEMS[x]); for (const s of SLOTS) { const i = r.gear && r.gear[s]; d.gear[s] = d.items.includes(i) && ITEMS[i].slot === s ? i : null; }
    if (r.tasks && typeof r.tasks === 'object') for (const t of TASKS) { const q = r.tasks[t.id]; if (q && typeof q === 'object') d.tasks[t.id] = { p: n(q.p, 0, 1e6, 0), done: !!q.done, got: !!q.got && !!q.done }; }
    if (r.day && typeof r.day.date === 'string') { d.day.date = r.day.date; d.day.got = list(r.day.got, x => DAILY.some(t => t.id === x)); if (r.day.p && typeof r.day.p === 'object') for (const t of DAILY) d.day.p[t.id] = n(r.day.p[t.id], 0, 1e6, 0); }
    const q = r.rec || {}, e = d.rec; for (const k of ['best', 'runs', 'combo', 'vmax', 'score', 'tricks', 'falls', 'clean', 'earned']) e[k] = n(q[k], 0, 1e9, 0);
    for (const k of ['splits', 'seg', 'last']) if (Array.isArray(q[k]) && q[k].length <= 16 && q[k].every(x => x === null || typeof x === 'number' && isFinite(x) && x >= 0)) e[k] = q[k].slice();
    if (q.kinds && typeof q.kinds === 'object') for (const k in q.kinds) if (k.length < 24) e.kinds[k] = n(q.kinds[k], 0, 1e9, 0);
    if (r.hints && typeof r.hints === 'object') for (const k in r.hints) if (k.length < 24) d.hints[k] = !!r.hints[k];
    if (r.set && typeof r.set === 'object') for (const k in d.set) { const v = r.set[k], z = d.set[k]; if (typeof v === typeof z) d.set[k] = typeof z === 'number' ? n(v, 0, { sens: 3, btn: 1.5 }[k] || 1, z) : k === 'gfx' && !['fast', 'auto', 'high'].includes(v) ? 'auto' : v; }
    d.lastRun = typeof r.lastRun === 'string' ? r.lastRun.slice(0, 40) : '';
    return d;
  },
  parse(s) { if (!s) return null; try { return this.clean(JSON.parse(s)); } catch (e) { return null; } },
  load() {
    this.temp = !LS.test(); const raw = LS.get(KEY_P); let d = this.parse(raw);
    if (!d && raw) { d = this.parse(LS.get(KEY_B)); LS.set(KEY_P + '.broken', raw.slice(0, 20000)); this.note = d ? 'Сохранение было повреждено. Восстановлена последняя целая копия.' : 'Сохранение было повреждено, прогресс начат заново.'; }
    const fresh = !d; this.d = d || PROF0();
    /* перенос из первой версии: старые ключи читаем, но не удаляем */
    const old = parseFloat(LS.get('karniz.best')); if (old > 0 && isFinite(old) && !(this.d.rec.best > 0)) { this.d.rec.best = old; this.d.rec.runs = Math.max(1, this.d.rec.runs); if (fresh) this.d.set.mute = LS.get('karniz.mute') === '1'; }
    else if (fresh && LS.get('karniz.mute') === '1') this.d.set.mute = true;
    this.rollDay(); if (this.temp) this.note = 'Браузер не даёт сохранять данные: прогресс будет временным.'; this.save();
  },
  save() {
    if (this.temp) return false; const s = JSON.stringify(this.d), prev = LS.get(KEY_P); if (prev === s) return true;
    if (prev && this.parse(prev)) LS.set(KEY_B, prev);
    if (!LS.set(KEY_P, s)) { LS.del(KEY_G); if (!LS.set(KEY_P, s)) { this.temp = true; this.note = 'Место для сохранений закончилось: прогресс будет временным.'; return false; } }
    return true;
  },
  touch() { this.save(); for (const f of this.subs) f(); },
  reset() { const s = this.d.set; this.d = PROF0(); this.d.set = s; LS.del(KEY_G); LS.del(KEY_B); LS.del('karniz.best'); this.rollDay(); this.touch(); },
  /* --- деньги и опыт --- */
  earn(n) { n = Math.max(0, Math.floor(n)); this.d.credits += n; this.d.rec.earned += n; return n; },
  addXp(n) { const a = levelOf(this.d.xp).l; this.d.xp += Math.max(0, Math.floor(n)); const b = levelOf(this.d.xp).l; let pay = 0; for (let l = a + 1; l <= b; l++) pay += levelPay(l); if (b > a) { this.earn(pay); emit('level', b, pay); } return b - a; },
  /* Покупка: проверка владения и баланса и списание идут одним синхронным действием */
  buying: false,
  buy(kind, id) {
    const it = kind === 'char' ? CHARS[id] : ITEMS[id], own = kind === 'char' ? this.d.chars : this.d.items;
    if (!it || this.buying) return 'busy'; if (own.includes(id)) return 'owned'; if (this.d.credits < it.price) return 'poor';
    this.buying = true; this.d.credits -= it.price; own.push(id); if (kind === 'item') Tasks.set('collect', this.d.items.length); this.touch(); setTimeout(() => { this.buying = false; }, 350); return 'ok';
  },
  owns(kind, id) { return (kind === 'char' ? this.d.chars : this.d.items).includes(id); },
  selectChar(id) { if (!this.owns('char', id)) return false; this.d.char = id; this.touch(); return true; },
  equip(id) { const it = ITEMS[id]; if (!it || !this.owns('item', id)) return false; this.d.gear[it.slot] = id; this.touch(); return true; },
  unequip(slot) { this.d.gear[slot] = null; this.touch(); },
  rollDay() { const t = new Date(), date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; if (this.d.day.date !== date) this.d.day = { date, p: {}, got: [] }; }
};

/* ---------- Задания ---------- */
const TASKS = [
  { id: 'first', n: 'Первые шаги', d: 'Добеги до первого чекпоинта', max: 1, pay: 10, xp: 30 },
  { id: 'walls', n: 'По стенам', d: 'Два WALL KICK подряд, не касаясь земли, в «Колодце»', max: 2, pay: 20, xp: 60 },
  { id: 'tech', n: 'Чистая техника', d: 'VAULT и SLIDE за пять секунд', max: 2, pay: 15, xp: 40 },
  { id: 'bay', n: 'Без права на ошибку', d: 'От «Залива» до «Уступов» без падений и рестартов', max: 1, pay: 20, xp: 60 },
  { id: 'speed', n: 'Скорость', d: 'Разгонись до 60 км/ч', max: 60, unit: 'км/ч', pay: 15, xp: 40 },
  { id: 'combo', n: 'Комбинация', d: 'Собери комбо ×5', max: 5, pay: 15, xp: 40 },
  { id: 'clean', n: 'Идеальный забег', d: 'Вся трасса без падений и рестартов', max: 1, pay: 50, xp: 150 },
  { id: 'collect', n: 'Коллекционер', d: 'Купи три предмета экипировки', max: 3, pay: 30, xp: 80 },
  { id: 'three', n: 'Покоритель крыш', d: 'Заверши трассу три раза', max: 3, pay: 40, xp: 120 },
  { id: 'record', n: 'Личный рекорд', d: 'Улучши своё лучшее время', max: 1, pay: 30, xp: 100 }
];
/* Задания дня: три из списка, набор зависит от даты, поэтому одинаков весь день */
const DAILY = [
  { id: 'd_kick', n: 'Отскоки', d: '8 WALL KICK за день', max: 8, k: 'WALL KICK' }, { id: 'd_vault', n: 'Перемахи', d: '12 VAULT за день', max: 12, k: 'VAULT' },
  { id: 'd_slide', n: 'Под балкой', d: '6 SLIDE за день', max: 6, k: 'SLIDE' }, { id: 'd_roll', n: 'Мягкая посадка', d: '6 перекатов за день', max: 6, k: 'ROLL' },
  { id: 'd_bounce', n: 'Батутист', d: '4 BOUNCE за день', max: 4, k: 'BOUNCE' }, { id: 'd_wall', n: 'Поперёк стен', d: '6 WALL RUN за день', max: 6, k: 'WALL RUN' },
  { id: 'd_cp', n: 'Дистанция', d: 'Пройди 9 чекпоинтов за день', max: 9 }, { id: 'd_fin', n: 'До конца', d: 'Дойди до финиша', max: 1 },
  { id: 'd_combo', n: 'Длинная связка', d: 'Комбо ×8', max: 8 }, { id: 'd_fast', n: 'На пределе', d: 'Разгонись до 70 км/ч', max: 70, unit: 'км/ч' }
];
const DAY_PAY = 10, DAY_XP = 30;
const Tasks = {
  t0: { v: -99, s: -99 }, kicks: 0, hud: null,
  state(id) { return Prof.d.tasks[id] || (Prof.d.tasks[id] = { p: 0, done: false, got: false }); },
  /* прогресс только растёт; выполненное задание больше не меняется */
  set(id, v) {
    const t = TASKS.find(x => x.id === id), s = this.state(id); if (s.done) return; v = Math.min(v, t.max); if (v <= s.p) return; s.p = v;
    if (v >= t.max) { s.done = true; Prof.save(); emit('task', t); } else if (t.max > 1 && t.max < 10) emit('taskStep', t, v);
  },
  soft(id, v) { const s = this.state(id); if (!s.done) s.p = v; }, // счётчик, который может обнулиться (отскоки до касания земли)
  claim(id) { const t = TASKS.find(x => x.id === id), s = this.state(id); if (!t || !s.done || s.got) return 0; s.got = true; Prof.earn(t.pay); Prof.addXp(t.xp); Prof.touch(); return t.pay; },
  today() { Prof.rollDay(); let h = 7; for (const c of Prof.d.day.date) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; const R = mulberry(h), a = DAILY.slice(), o = []; while (o.length < 3) o.push(a.splice(R() * a.length | 0, 1)[0]); return o; },
  dayAdd(id, v, max) { const d = Prof.d.day; if (!this.list) this.list = this.today(); const t = this.list.find(x => x.id === id); if (!t) return; const was = d.p[id] || 0, now = Math.min(t.max, max ? Math.max(was, v) : was + v); if (now === was) return; d.p[id] = now; if (now >= t.max) { Prof.save(); emit('task', t); } },
  claimDay(id) { const t = this.today().find(x => x.id === id), d = Prof.d.day; if (!t || (d.p[id] || 0) < t.max || d.got.includes(id)) return 0; d.got.push(id); Prof.earn(DAY_PAY); Prof.addXp(DAY_XP); Prof.touch(); return DAY_PAY; },
  ready() { return TASKS.filter(t => { const s = Prof.d.tasks[t.id]; return s && s.done && !s.got; }).length + this.today().filter(t => (Prof.d.day.p[t.id] || 0) >= t.max && !Prof.d.day.got.includes(t.id)).length; },
  /* --- события забега --- */
  trick(name, combo) {
    const now = RUN.t; Prof.d.rec.tricks++; Prof.d.rec.kinds[name] = (Prof.d.rec.kinds[name] || 0) + 1;
    if (name === 'VAULT') this.t0.v = now; if (name === 'SLIDE') this.t0.s = now;
    if (name === 'VAULT' || name === 'SLIDE') { const other = name === 'VAULT' ? this.t0.s : this.t0.v; if (now - other <= 5) this.set('tech', 2); else this.soft('tech', 1); }
    if (name === 'WALL KICK' && RUN.cp === 2) { this.kicks++; if (this.kicks >= 2) this.set('walls', 2); else this.soft('walls', 1); }
    this.set('combo', combo); this.dayAdd('d_combo', combo, 1); const k = name === 'PERFECT LANDING' ? 'ROLL' : name === 'SLAM BOUNCE' ? 'BOUNCE' : name; for (const t of DAILY) if (t.k === k) this.dayAdd(t.id, 1);
  },
  ground() { if (this.kicks) { this.kicks = 0; this.soft('walls', 0); } },
  speed(kmh) { const v = Math.floor(kmh), s = this.state('speed'); if (v > s.p && !s.done) this.set('speed', v); if (v > (Prof.d.day.p.d_fast || 0)) this.dayAdd('d_fast', v, 1); }
};

/* ---------- Экономика забега: каждая награда привязана к runId и выдаётся один раз ---------- */
const PAY = { cp: 5, fin: 55, kinds: 10, clean: 10 }, XP = { cp: 20, fin: 120, rec: 100, combo: [[5, 10], [10, 15], [15, 20], [20, 30]] };
const Eco = {
  run: null, // { id, paid, tasks, kinds, fin, credits, xp, combo }
  begin() { const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); this.run = { id, paid: [], tasks: [], kinds: {}, fin: false, credits: 0, xp: 0, combo: 0, bay: -1, rows: [], lvl0: levelOf(Prof.d.xp).l }; Prof.d.lastRun = id; Tasks.t0.v = Tasks.t0.s = -99; Tasks.kicks = 0; Tasks.list = Tasks.today(); return id; },
  give(cr, xp) { const r = this.run; if (cr) { Prof.earn(cr); r.credits += cr; } if (xp) { r.xp += xp; Prof.addXp(xp); } },
  checkpoint(i) {
    const r = this.run; if (!r || r.paid.includes(i)) return 0; r.paid.push(i); this.give(PAY.cp, XP.cp); emit('credits', PAY.cp);
    Tasks.set('first', 1); Tasks.dayAdd('d_cp', 1); if (i === 5) r.bay = RUN.falls; if (i === 6 && r.bay === RUN.falls) Tasks.set('bay', 1); Prof.touch(); return PAY.cp;
  },
  trick(name, combo) {
    const r = this.run; if (!r || r.fin) return; r.kinds[name === 'PERFECT LANDING' ? 'ROLL' : name === 'SLAM BOUNCE' ? 'BOUNCE' : name] = 1; Tasks.trick(name, combo);
    for (const [n, x] of XP.combo) if (combo >= n && r.combo < n) { r.combo = n; this.give(0, x); }
  },
  /* Финиш: считаем строки награды, сразу пишем в профиль. Повторный вызов ничего не выдаёт */
  finish() {
    const r = this.run, q = Prof.d.rec; if (!r || r.fin) return null; r.fin = true;
    const kinds = Object.keys(r.kinds).length, clean = RUN.falls === 0, old = q.best, rec = !(old > 0) || RUN.t < old - 1e-9, better = old > 0 && RUN.t < old - 1e-9, prev = { best: old, splits: q.splits.slice() };
    r.rows = [['Чекпоинты', `${r.paid.length} × ${PAY.cp}`, r.paid.length * PAY.cp], ['Финиш', '', PAY.fin], ['Пять видов трюков', `${Math.min(kinds, 5)} из 5`, kinds >= 5 ? PAY.kinds : 0], ['Без падений и рестартов', clean ? '' : `${RUN.falls} ${plural(RUN.falls, 'срыв', 'срыва', 'срывов')}`, clean ? PAY.clean : 0]];
    const xp = XP.fin + (better ? XP.rec : 0); this.give(PAY.fin + (kinds >= 5 ? PAY.kinds : 0) + (clean ? PAY.clean : 0), xp);
    q.runs++; if (clean) q.clean++; const seg = RUN.splits.map((t, i) => t - (i ? RUN.splits[i - 1] : 0)); q.seg = seg.map((t, i) => q.seg[i] > 0 ? Math.min(q.seg[i], t) : t); if (rec) { q.best = RUN.t; q.splits = RUN.splits.slice(); }
    this.stats(); Tasks.set('three', q.runs); Tasks.dayAdd('d_fin', 1); if (clean) Tasks.set('clean', 1); if (better) Tasks.set('record', 1); Prof.touch(); if (rec) LS.set('karniz.best', RUN.t.toFixed(2));
    return { rec, better, prev, clean, kinds, rows: r.rows, credits: r.credits, xp: r.xp, lvl0: r.lvl0 };
  },
  stats() { const q = Prof.d.rec; q.combo = Math.max(q.combo, RUN.best); q.vmax = Math.max(q.vmax, RUN.vmax); q.score = Math.max(q.score, P.score); }
};
