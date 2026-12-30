import { STAND, type Motion } from '../actors/actor';
import { getMap, MAPS } from '../data/maps';
import { DIFFS } from '../data/registry';
import { terrain } from '../sim/terrain';
import { btn, h, icon } from '../ui/dom';
import { openSettings, seg } from '../ui/settings';
import { EMPTY_HOST, type App, type Screen } from './app';
import { openShop } from './edit';
export class MenuScreen implements Screen {
  readonly name = 'menu'; readonly root: HTMLElement; private map: string; private diff: string; private t = 0; private az = .42; private touch = 0; private panel: HTMLElement; private maps: HTMLElement; private spot: [number, number, number][] = [];
  constructor(private app: App) {
    this.map = app.store.data.map; this.diff = app.store.data.diff; app.resetWorld(); app.layer.clear();
    this.maps = h('div.maps', { role: 'radiogroup', 'aria-label': 'Остров' }, MAPS.map(m => { const c = h('button.mapc', { type: 'button', role: 'radio', 'aria-checked': String(m.id === this.map), 'data-map': m.id, class: m.id === this.map ? 'sel' : '', onclick: () => this.pick(m.id) }, app.thumbs.mapView(m.id), h('b', {}, m.name), h('span', {}, m.feature)); return c; }));
    const saved = app.match && app.match.phase !== 'final'; const go = saved ? h('div.go', {}, btn('Продолжить', () => { app.tapSound('start'); app.route(); }, 'main big wide', { 'data-id': 'continue' }), btn('Новая игра', () => app.confirm('Начать заново?', 'Текущая дуэль закончится, счёт не сохранится.', 'Начать', () => this.play()), 'big', { 'data-id': 'play' }), btn('Настройки', () => { app.tapSound(); openSettings(app); }, 'big', { style: { fontSize: '16px', padding: '8px' } })) : h('div.go', {}, btn('Играть', () => this.play(), 'main big', { 'data-id': 'play' }), btn('Настройки', () => { app.tapSound(); openSettings(app); }, 'big', { style: { fontSize: '16px', padding: '8px' } }));
    this.panel = h('div.menu', {}, this.maps, seg(DIFFS.map(d => [d.id, d.name] as [string, string]), this.diff, v => { this.diff = v; app.store.data.diff = v; app.store.touch(); app.tapSound('pick'); }, 'diff'), go, h('div', { style: { marginTop: '10px' } }, btn([icon('wrench', 20), 'Мастерская'], () => { app.tapSound(); openShop(app); }, 'soft small', { style: { width: '100%' }, 'data-id': 'shop' })));
    this.root = h('div', { style: { position: 'absolute', inset: 0 } }, h('div.title', {}, 'Mechanism', h('br'), 'Wars', h('br'), h('small', {}, 'Небесная дуэль')), this.panel);
    app.gest.host = { ...EMPTY_HOST, orbit: (dx, dy) => { this.touch = 3; this.az -= dx * .007; app.stage.rig.orbit(dx, dy); } }; app.gest.setMode('free'); this.world(true); if (app.store.memory) setTimeout(() => app.toast('Браузер не даёт сохранять игру. Счёт проживёт, пока открыта страница.', '', 4500), 600);
    setTimeout(() => this.maps.querySelector('.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 30);
  }
  private play() { this.app.tapSound('start'); this.app.start(this.map, this.diff); }
  private pick(id: string) { if (id === this.map) return; this.map = id; this.app.tapSound('pick'); this.app.store.data.map = id; this.app.store.touch(); for (const c of Array.from(this.maps.children)) { const on = (c as HTMLElement).dataset.map === id; c.classList.toggle('sel', on); c.setAttribute('aria-checked', String(on)); if (on) c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } this.world(false); }
  private world(snap: boolean) {
    const a = this.app, m = a.world(getMap(this.map)), t = terrain(m); a.layer.setDefense(m, { parts: [], wires: [] }); this.resize(snap); const [sx, sy] = m.start, put = (i: number, dx: number, dy: number) => { const x = sx + dx, y = sy + dy; this.spot[i] = [x + .5, t.level[y * t.w + x], y + .5]; }; put(0, -1, -1); put(1, 1, -1);
    [a.nick, a.rina].forEach((q, i) => { const p = this.spot[i]; q.root.visible = true; q.place(p[0], p[1], p[2], Math.PI + (i ? -.35 : .35)); q.setMood('idle'); });
  }
  resize(snap = true) { const r = this.app.stage.rig, wide = innerHeight <= 480, p = this.panel.getBoundingClientRect(); r.inset = wide ? { top: 14, bottom: 14, left: 14, right: innerWidth - p.left + 10 } : { top: (this.root.querySelector('.title small') as HTMLElement).getBoundingClientRect().bottom + (innerWidth > 700 ? 30 : 4), bottom: innerHeight - p.top + 14, left: 0, right: 0 }; const f = r.fit(this.az, .82, 1.0); if (snap) r.snap(f); else r.glideTo(f, .5); }
  update(dt: number) {
    this.t += dt; const a = this.app, r = a.stage.rig; this.touch = Math.max(0, this.touch - dt); if (!r.gliding && !this.touch && !a.set.calm) { this.az += dt * .11; const f = r.fit(this.az, .82, 1.0); r.to = f; }
    a.layer.update(dt, null, null, 1); const T = this.t % 14; [a.nick, a.rina].forEach((q, i) => { const p = this.spot[i], m: Motion = { ...STAND, x: p[0], y: p[1], z: p[2] }; const wave = i ? T > 8 && T < 10.6 : T > 2 && T < 4.6; q.setMood(wave ? 'win' : 'idle'); q.face(r.cur.az + Math.PI + (i ? -.3 : .3)); q.update(dt, m); });
  }
  exit() {}
}
