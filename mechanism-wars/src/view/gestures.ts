/** Указатели: касание, долгое нажатие, орбита, сдвиг и масштаб, джойстик и обзор. Источник ввода один на холст. */
export interface GestureHost { tap(x: number, y: number): void; hover?(x: number, y: number): void; press?(x: number, y: number): void; release?(moved: boolean): void; orbit(dx: number, dy: number): void; pan(dx: number, dy: number): void; zoom(k: number, x: number, y: number): void; /** true: удержание обработано, касание больше не нажатие. 'aim': дальше палец наводит модель, отпускание ставит её. */ long?(x: number, y: number): boolean | 'aim'; drag?(x: number, y: number, start: boolean): boolean }
export interface Stick { x: number; y: number; on: boolean; bx: number; by: number }
interface Ptr { id: number; x: number; y: number; sx: number; sy: number; t: number; ts: number; moved: boolean; aimed?: boolean; role: 'cam' | 'stick' | 'look' | 'pan' | 'orbit' | 'drag' | 'aim' }
const TAP = 8, LONG = 460;
export class Gestures {
  mode: 'free' | 'run' | 'off' = 'free'; host: GestureHost; readonly stick: Stick = { x: 0, y: 0, on: false, bx: 0, by: 0 }; stickR = 56; left = false; fixed = false; lookScale = 1; onStick: ((s: Stick) => void) | null = null; private p = new Map<number, Ptr>(); private multi = false; private d0 = 0; private c0 = { x: 0, y: 0 }; private longT = 0; readonly keys = new Set<string>(); lastTouch = 0; home: () => { x: number; y: number } = () => ({ x: 90, y: innerHeight - 110 });
  constructor(readonly el: HTMLElement, host: GestureHost) {
    this.host = host; const o = { passive: false } as const; el.addEventListener('pointerdown', this.down, o); el.addEventListener('pointermove', this.move, o); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(k, this.up as EventListener, o); el.addEventListener('wheel', this.wheel, o); el.addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['touchstart', 'touchmove', 'gesturestart'] as const) el.addEventListener(k, e => e.preventDefault(), o);
    addEventListener('blur', () => this.reset()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
  }
  reset() { this.p.clear(); this.multi = false; clearTimeout(this.longT); this.keys.clear(); this.setStick(0, 0, false); }
  setMode(m: 'free' | 'run' | 'off') { if (this.mode !== m) { this.reset(); this.mode = m; } }
  private setStick(x: number, y: number, on: boolean) { const s = this.stick; s.x = x; s.y = y; s.on = on; this.onStick?.(s); }
  private pos(e: PointerEvent) { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width }; }
  private down = (e: PointerEvent) => {
    if (this.mode === 'off') return; e.preventDefault(); const q = this.pos(e); try { this.el.setPointerCapture(e.pointerId); } catch { /* указатель уже снят */ } const p: Ptr = { id: e.pointerId, x: q.x, y: q.y, sx: q.x, sy: q.y, t: performance.now(), ts: e.timeStamp, moved: false, role: 'cam' }; if (e.pointerType === 'touch') this.lastTouch = p.t;
    if (this.mode === 'run') { const side = q.x < q.w / 2 !== this.left; const has = [...this.p.values()].some(k => k.role === 'stick'); if (side && !has && e.pointerType !== 'mouse') { p.role = 'stick'; const h = this.home(); this.stick.bx = this.fixed ? h.x : q.x; this.stick.by = this.fixed ? h.y : q.y; this.p.set(p.id, p); this.aim(q.x, q.y); return; } p.role = 'look'; this.p.set(p.id, p); return; }
    if (e.pointerType === 'mouse') { p.role = e.button === 2 ? 'orbit' : e.button === 1 || e.shiftKey ? 'pan' : 'cam'; } this.p.set(p.id, p);
    if (this.p.size === 2) { this.multi = true; clearTimeout(this.longT); this.host.release?.(true); this.pinch0(); } else if (this.p.size === 1) { this.multi = false; if (p.role === 'cam') { if (this.host.drag?.(q.x, q.y, true)) p.role = 'drag'; this.host.press?.(q.x, q.y); clearTimeout(this.longT); this.longT = setTimeout(() => { if (p.moved || this.multi || !this.p.has(p.id)) return; const r = this.host.long?.(p.x, p.y); if (r === 'aim') p.role = 'aim'; else if (r) { p.moved = true; this.host.release?.(true); } }, LONG) as unknown as number; } }
  };
  private pinch0() { const [a, b] = [...this.p.values()]; this.d0 = Math.hypot(a.x - b.x, a.y - b.y); this.c0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  private aim(x: number, y: number) { const s = this.stick; let dx = (x - s.bx) / this.stickR, dy = (y - s.by) / this.stickR; const m = Math.hypot(dx, dy); if (m > 1) { if (!this.fixed && m > 1.35) { s.bx += dx / m * (m - 1.35) * this.stickR; s.by += dy / m * (m - 1.35) * this.stickR; } dx /= m; dy /= m; } this.setStick(dx, dy, true); }
  private move = (e: PointerEvent) => {
    const p = this.p.get(e.pointerId), q = this.pos(e); if (!p) { if (e.pointerType === 'mouse' && this.mode === 'free') this.host.hover?.(q.x, q.y); return; } e.preventDefault(); const dx = q.x - p.x, dy = q.y - p.y; p.x = q.x; p.y = q.y; if (p.role === 'aim' && !this.multi) {
      // на медленном устройстве таймер удержания обгоняет очередь событий: решает время самого движения
      if (!p.aimed && e.timeStamp - p.ts < LONG) p.role = 'cam'; else { p.aimed = true; this.host.press?.(q.x, q.y); return; }
    } if (!p.moved && Math.hypot(q.x - p.sx, q.y - p.sy) > TAP) { p.moved = true; clearTimeout(this.longT); if (p.role === 'cam') this.host.release?.(true); }
    if (this.mode === 'run') { if (p.role === 'stick') this.aim(q.x, q.y); else this.host.orbit(dx * this.lookScale, dy * .5 * this.lookScale); return; }
    if (this.p.size >= 2) { const [a, b] = [...this.p.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (d > 10 && this.d0 > 10) this.host.zoom(this.d0 / d, c.x, c.y); this.host.pan(c.x - this.c0.x, c.y - this.c0.y); this.d0 = d; this.c0 = c; for (const k of this.p.values()) k.moved = true; return; }
    if (!p.moved || this.multi) return; if (p.role === 'drag') this.host.drag?.(q.x, q.y, false); else if (p.role === 'pan') this.host.pan(dx, dy); else this.host.orbit(dx, dy);
  };
  private up = (e: PointerEvent) => {
    const p = this.p.get(e.pointerId); if (!p) return; this.p.delete(e.pointerId); clearTimeout(this.longT); if (p.role === 'stick') { this.setStick(0, 0, false); return; } if (this.mode === 'run') return;
    if (p.role === 'cam' || p.role === 'drag' || p.role === 'aim') { if (e.type === 'pointerup' && !p.moved && !this.multi) { this.host.tap(p.x, p.y); } else this.host.release?.(p.moved || this.multi); } if (!this.p.size) this.multi = false; else if (this.p.size === 2) this.pinch0();
  };
  private wheel = (e: WheelEvent) => { e.preventDefault(); if (this.mode === 'off') return; const q = this.el.getBoundingClientRect(); this.host.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0032), e.clientX - q.left, e.clientY - q.top); };
  /** Вектор движения в экранных осях: x вправо, y вверх. Мёртвая зона 10%, дальше плавно. */
  vector(): [number, number] { let x = 0, y = 0; const k = this.keys; if (k.has('KeyA') || k.has('ArrowLeft')) x--; if (k.has('KeyD') || k.has('ArrowRight')) x++; if (k.has('KeyW') || k.has('ArrowUp')) y++; if (k.has('KeyS') || k.has('ArrowDown')) y--; const m = Math.hypot(x, y); if (m) return [x / m, y / m]; const s = this.stick; if (!s.on) return [0, 0]; const d = Math.hypot(s.x, s.y); if (d < .1) return [0, 0]; const f = Math.min(1, (d - .1) / .75); return [s.x / d * f, -s.y / d * f]; }
}
