import './ui/style.css';
import { validateData } from './data/registry';
import { App } from './session/app';
import { MenuScreen } from './session/menu';
import { openStage } from './session/stages';
import BrainWorker from './ai/worker?worker&inline';
import { btn, h } from './ui/dom';
const canvas = document.getElementById('view') as HTMLCanvasElement, ui = document.getElementById('ui')!;
function noGl() { ui.replaceChildren(h('div.cover', {}, h('div.sheet', { 'data-id': 'nogl' }, h('h2', {}, 'Не получилось включить 3D'), h('p.sub', {}, 'Браузер не дал игре доступ к графике. Закрой лишние вкладки, проверь, что в настройках браузера включён WebGL, и попробуй ещё раз.'), btn('Попробовать снова', () => location.reload(), 'main', { style: { width: '100%' } })))); }
function boot() {
  const bad = validateData(); if (bad.length) throw new Error(bad.join('; ')); if (new URLSearchParams(location.search).has('nogl')) { noGl(); return; } let app: App; try { app = new App(canvas, ui, () => new BrainWorker()); } catch (e) { console.warn(e); noGl(); return; }
  app.onMenu = () => { app.dropBuilder(); app.show(new MenuScreen(app)); }; app.onRoute = () => openStage(app); app.onMenu(); void document.fonts?.ready.then(() => app.screen?.resize?.()); (window as unknown as { mw: App }).mw = app;
}
boot();
