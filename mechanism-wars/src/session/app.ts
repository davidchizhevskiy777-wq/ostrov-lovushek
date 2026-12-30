/** Приложение: общий цикл, экраны, окна, сохранение и маршрут матча. */
import * as THREE from 'three';
import { Actor } from '../actors/actor';
import type { BuildResult } from '../ai/builder';
import { Sound } from '../audio/sound';
import { getMap } from '../data/maps';
import { DeviceLayer } from '../devices/layer';
import { Overlay } from '../editor/overlay';
import { btn, h, icon } from '../ui/dom';
import { Thumbs } from '../ui/thumbs';
import { Fx } from '../view/fx';
import { Gestures, type GestureHost } from '../view/gestures';
import { Stage } from '../view/stage';
import { Brain, type MakeWorker, type Task } from './brain';
import { cur, isMirrored, newMatch, roundMap, seedFor, setTheirs, type Match } from './match';
import { Store } from './save';
export interface Screen { root: HTMLElement; update(dt: number): void; exit(): void; key?(e: KeyboardEvent): boolean | void; pause?(): void; resize?(): void; readonly name: string }
export const EMPTY_HOST: GestureHost = { tap() {}, orbit() {}, pan() {}, zoom() {} };
export class App {
  readonly stage: Stage; readonly layer = new DeviceLayer(); readonly overlay = new Overlay(); readonly fx = new Fx(); readonly sound = new Sound(); readonly store = new Store(); readonly brain: Brain; readonly gest: Gestures; readonly nick = new Actor('nick'); readonly rina = new Actor('rina'); readonly thumbs: Thumbs; screen: Screen | null = null; private modals: { el: HTMLElement; done: () => void }[] = []; private last = 0; private raf = 0; lost = false; builder: { key: string; task: Task<BuildResult>; p: number; seen: number; res: BuildResult | null; err: string } | null = null; lastBuild: BuildResult | null = null; onMenu: () => void = () => {}; onRoute: () => void = () => {}; frames = 0; cpu = 0; private toastT = 0; private toastEl: HTMLElement | null = null;
  constructor(readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, mk: MakeWorker | null) {
    this.stage = new Stage(canvas); const s = this.stage.scene; s.add(this.layer.group, this.overlay.group, this.fx.group, this.nick.root, this.rina.root); this.nick.root.visible = this.rina.root.visible = false; this.thumbs = new Thumbs(this.stage); this.brain = new Brain(mk); this.gest = new Gestures(canvas, EMPTY_HOST); this.applySettings();
    addEventListener('resize', () => this.resize()); window.visualViewport?.addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => { this.screen?.pause?.(); setTimeout(() => this.resize(), 120); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.screen?.pause?.(); this.sound.pause(true); this.store.flush(); } else { this.sound.pause(false); this.last = 0; } }); addEventListener('pagehide', () => this.store.flush());
    const un = () => this.sound.unlock(); for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, un, { capture: true, passive: true }); addEventListener('keydown', this.key); window.addEventListener('keyup', (e: KeyboardEvent) => this.gest.keys.delete(e.code));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.screen?.pause?.(); this.cover('Восстанавливаю картинку', 'Матч стоит на паузе, ничего не потеряно.'); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.stage.restore(); this.thumbs.invalidate(); this.cover(null); }); this.raf = requestAnimationFrame(this.loop);
  }
  get set() { return this.store.data.settings; }
  get match(): Match | null { return this.store.data.match; }
  applySettings() { const s = this.set; this.sound.vol = s.sound; this.sound.music = s.music; this.sound.levels(); this.gest.left = s.left; this.gest.fixed = s.stickFixed; this.gest.lookScale = s.look; this.gest.stickR = 56 * s.stick; this.fx.reduced = s.calm; this.stage.still = s.calm; this.ui.classList.toggle('calm', s.calm); if (this.stage.setting !== s.quality) this.stage.setQuality(s.quality); this.store.touch(); }
  private loop = (t: number) => {
    this.raf = requestAnimationFrame(this.loop); if (this.lost) return; const raw = this.last ? (t - this.last) / 1000 : 1 / 60; this.last = t; const dt = raw > .25 ? 1 / 60 : Math.max(.0005, raw), c0 = performance.now(); this.frames++;
    if (this.thumbs.busy) this.thumbs.pump(this.screen?.name === 'run' ? 0 : 9); this.screen?.update(dt); this.fx.update(dt); this.overlay.update(dt); this.stage.render(dt); this.cpu += (performance.now() - c0 - this.cpu) * .05;
  };
  resize() { this.stage.resize(); this.screen?.resize?.(); }
  private key = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'text') return; if (e.code === 'Escape') { if (this.modals.length) { const m = this.modals[this.modals.length - 1]; if (m.el.dataset.esc !== 'no') m.done(); } else this.screen?.pause?.(); e.preventDefault(); return; } if (this.modals.length) return; if (/^(Key[WASD]|Arrow)/.test(e.code) && !e.metaKey && !e.ctrlKey) this.gest.keys.add(e.code); if (this.screen?.key?.(e)) e.preventDefault(); };
  show(s: Screen) { this.closeModals(); this.screen?.exit(); this.screen?.root.remove(); this.screen = s; this.ui.prepend(s.root); s.resize?.(); }
  /** Чистая сцена перед новым экраном. */
  resetWorld() { this.overlay.clear(); this.overlay.showPath = false; this.fx.clear(); this.layer.dropShots(); this.layer.unfade(); this.layer.preview = null; this.nick.root.visible = this.rina.root.visible = false; this.nick.hideRing = this.rina.hideRing = false; for (const a of [this.nick, this.rina]) { a.setMood('play'); a.setGround(() => 0); } this.gest.host = EMPTY_HOST; this.gest.setMode('free'); this.stage.rig.shake = 0; }
  modal(kids: Node[], o: { esc?: boolean; cls?: string; low?: boolean; onClose?: () => void } = {}): () => void { const el = h('div.scrim' + (o.low ? '.low' : ''), { class: o.cls ?? '', role: 'dialog', 'aria-modal': 'true' }, h('div.sheet', {}, ...kids)); if (o.esc === false) el.dataset.esc = 'no'; let open = true; const m = { el, done: () => { if (!open) return; open = false; el.remove(); this.modals = this.modals.filter(x => x !== m); o.onClose?.(); } }; if (o.esc !== false) el.addEventListener('click', e => { if (e.target === el) m.done(); }); this.modals.push(m); this.ui.append(el); this.gest.reset(); return m.done; }
  closeModals() { for (const m of [...this.modals]) { m.el.remove(); } this.modals = []; }
  get modalOpen() { return this.modals.length > 0; }
  confirm(title: string, text: string, yes: string, on: () => void, no = 'Отмена') { const c = this.modal([h('h2', {}, title), h('p.sub', {}, text), h('div.row.fill', {}, btn(no, () => { this.sound.play('tap'); c(); }, 'soft'), btn(yes, () => { this.sound.play('tap'); c(); on(); }, 'main'))]); }
  toast(text: string, k: '' | 'bad' | 'good' = '', ms = 2200) { this.toastEl?.remove(); clearTimeout(this.toastT); const w = this.screen?.root.querySelector('.under') ?? this.ui; this.toastEl = h('div.toast.card', { class: k, role: 'status' }, text); w.append(this.toastEl); this.toastT = setTimeout(() => { this.toastEl?.remove(); this.toastEl = null; }, ms) as unknown as number; }
  private coverEl: HTMLElement | null = null;
  cover(title: string | null, text = '', b?: HTMLElement) { this.coverEl?.remove(); this.coverEl = null; if (title === null) return; this.coverEl = h('div.cover', {}, h('div.sheet', {}, h('h2', {}, title), h('p.sub', {}, text), b ?? null)); this.ui.append(this.coverEl); }
  tapSound(n = 'tap') { this.sound.play(n); }
  // ---- матч ----
  start(map: string, diff: string) { this.dropBuilder(); this.store.data.map = map; this.store.data.diff = diff; this.store.data.match = newMatch(map, diff, (Math.random() * 0xffffffff) >>> 0); this.store.touch(true); this.route(); }
  route() { if (!this.match) { this.onMenu(); return; } this.store.touch(true); this.ensureBuilder(); this.onRoute(); }
  dropBuilder() { this.builder?.task.cancel(); this.builder = null; }
  /** Соперник обдумывает защиту в фоне с начала пары: карта и правила те же, твоя постройка ему не видна. */
  ensureBuilder() {
    const m = this.match; if (!m || cur(m).theirs || m.phase === 'final') return; const key = `${m.id}:${m.round}`; if (this.builder?.key === key && !this.builder.err) return; this.dropBuilder(); const round = m.round;
    const task = this.brain.run({ kind: 'build', map: m.map, mirrored: isMirrored(m), diff: m.diff, round, seed: seedFor(m, 'build'), habits: m.habits, past: m.pairs.map(p => p.theirs).filter(d => !!d) }, p => { if (p.t === 'p' && this.builder?.key === key) { this.builder.p = p.p; this.builder.seen = p.seen; } }); const b = this.builder = { key, task, p: 0, seen: 0, res: null as BuildResult | null, err: '' };
    task.done.then(r => { if (this.builder !== b || this.match !== m) return; b.res = r; b.p = 1; this.lastBuild = r; setTheirs(m, round, r.def, r.proof, r.steps.filter(s => s.part).map(s => ({ id: s.part!.id, why: s.why }))); this.store.touch(); }, e => { if (this.builder === b) b.err = String((e as Error).message); });
  }
  world(map = this.match ? roundMap(this.match) : getMap('cloud')) { this.stage.setMap(map); return map; }
}
export { icon, THREE };
