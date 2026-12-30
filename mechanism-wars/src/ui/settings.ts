import type { App } from '../session/app';
import type { Settings } from '../session/save';
import { btn, h, icon } from './dom';
export function slider(v: number, a: number, b: number, step: number, on: (v: number) => void, label: string): HTMLInputElement { const i = h('input', { type: 'range', min: a, max: b, step, value: v, 'aria-label': label }) as HTMLInputElement; const f = () => i.style.setProperty('--f', `${(+i.value - a) / (b - a) * 100}%`); f(); i.addEventListener('input', () => { f(); on(+i.value); }); return i; }
export function toggle(v: boolean, on: (v: boolean) => void, label: string): HTMLElement { const b = h('button.sw', { type: 'button', role: 'switch', 'aria-checked': String(v), 'aria-label': label }); b.addEventListener('click', () => { v = !v; b.setAttribute('aria-checked', String(v)); on(v); }); return b; }
export function seg<T extends string>(opts: [T, string][], v: T, on: (v: T) => void, cls = ''): HTMLElement { const r = h('div.seg', { class: cls, role: 'radiogroup' }); for (const [k, n] of opts) { const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), class: k === v ? 'sel' : '', onclick: () => { for (const c of Array.from(r.children)) { c.classList.toggle('sel', c === b); c.setAttribute('aria-checked', String(c === b)); } on(k); } }, n); r.append(b); } return r; }
export function openSettings(app: App, onClose?: () => void) {
  const s = app.set, up = <K extends keyof Settings>(k: K, v: Settings[K]) => { s[k] = v; app.applySettings(); }; const row = (n: string, c: HTMLElement) => h('label', {}, h('span', {}, n), c);
  const close = app.modal([h('h2', {}, 'Настройки'), h('div.set', {},
    row('Звуки', slider(s.sound, 0, 1, .05, v => { up('sound', v); app.sound.play('tap'); }, 'Громкость звуков')), row('Музыка', slider(s.music, 0, 1, .05, v => up('music', v), 'Громкость музыки')), row('Скорость обзора', slider(s.look, .4, 2, .1, v => up('look', v), 'Скорость обзора')), row('Размер джойстика', slider(s.stick, .8, 1.4, .1, v => up('stick', v), 'Размер джойстика')),
    row('Джойстик на месте', toggle(s.stickFixed, v => up('stickFixed', v), 'Джойстик на месте')), row('Для левшей', toggle(s.left, v => up('left', v), 'Для левшей')), row('Меньше движения', toggle(s.calm, v => up('calm', v), 'Меньше движения')), row('Подсказки', toggle(s.tips, v => up('tips', v), 'Подсказки')), row('Мысли соперника', toggle(s.diag, v => up('diag', v), 'Показывать мысли соперника'))),
    h('p', { style: { margin: '6px 0 5px' } }, 'Графика'), seg([['auto', 'Авто'], ['low', 'Лёгкая'], ['mid', 'Средняя'], ['high', 'Высокая']], s.quality, v => up('quality', v)), btn('Готово', () => { app.tapSound(); close(); }, 'blue', { style: { width: '100%' } })], { onClose });
}
export { icon };
