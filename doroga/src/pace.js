// Подстройка качества под устройство. Цель: 1920 точек в ширину и 60 кадров в секунду.
// Сначала убираем то, что почти не видно (дальнюю траву, частоту теней, отражения), и только в самом конце чёткость.
export const STEPS = [
  { w: 1920, dens: 1, grass: 1, msaa: 4, refl: .45, sh: 2 },
  { w: 1920, dens: .85, grass: .8, msaa: 4, refl: .4, sh: 2 },
  { w: 1920, dens: .7, grass: .62, msaa: 4, refl: .33, sh: 3 },
  { w: 1800, dens: .6, grass: .5, msaa: 2, refl: .33, sh: 3 },
  { w: 1500, dens: .6, grass: .5, msaa: 2, refl: .33, sh: 3 },
  { w: 1200, dens: .55, grass: .45, msaa: 2, refl: .33, sh: 3 },
  { w: 900, dens: .5, grass: .4, msaa: 2, refl: .33, sh: 4 },
];
export const FIXED = { low: { ...STEPS[5] }, mid: { ...STEPS[1] }, high: { ...STEPS[0], w: 2700 } };
const mid = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
export class Pace {
  constructor() { this.step = 0; this.reset(); this.lock = 0; this.bad = {}; this.time = 0; this.run = null; this.fps = 0; this.gpu = null; this.capped = false; }
  reset() { this.d = []; this.g = []; this.sum = 0; this.good = 0; }
  // ms: промежуток между кадрами, gpu: сколько работала видеокарта (null, если неизвестно). Возвращает true, если шаг сменился.
  frame(ms, gpu = null) {
    this.time += ms; this.d.push(ms); this.sum += ms; if (gpu != null && gpu > 1) this.g.push(gpu); if (this.d.length < 40 && (this.d.length < 8 || this.sum < 1300)) return false;
    const m = mid(this.d), g = this.g.length > 2 ? mid(this.g) : null, good = this.good, was = this.step; this.reset(); this.fps = 1000 / m; this.gpu = g; this.capped = false;
    if (m > 18.5) {
      if (g != null && g < 12.5) { this.capped = true; this.run = null; return false; } // видеокарта свободна: частоту ограничил сам телефон (экономия заряда), картинку не трогаем
      if (this.time < this.lock) { this.capped = m < 36; return false; }
      const helps = this.run && (m <= this.run.m * .93 || (g != null && this.run.g != null && g < this.run.g * (1 - .05 * this.run.n))); if (this.run && this.run.n >= 3 && !helps) { this.step = this.run.from; this.lock = this.time + 45000; this.run = null; return this.step !== was; } // упрощение не помогло: вернуть как было
      if (this.step >= STEPS.length - 1) return false; if (!this.run || m < this.run.m * .93) this.run = { from: this.step, m, g, n: 0 };
      this.bad[this.step] = this.time + 90000; this.run.n++; this.step += m > 40 && this.step < STEPS.length - 2 ? 2 : 1; return true;
    }
    this.run = null; this.good = good + 1; const up = this.step - 1; if (up >= 0 && this.good >= (g == null ? 9 : 5) && (g == null || g < 10) && !(this.bad[up] > this.time)) { this.step = up; this.good = 0; return true; } return false;
  }
}
// сколько миллисекунд видеокарта рисовала кадр: ставим метку после кадра и ждём, когда она до неё дойдёт
export class GpuClock {
  constructor(gl) { this.gl = gl; this.on = !!gl.fenceSync; this.ms = null; this.busy = false; this.n = 0; const ch = new MessageChannel(); this.ch = ch; ch.port1.onmessage = () => this.poll(); }
  take() { const v = this.ms; this.ms = null; return v; }
  begin() { this.t0 = performance.now(); }
  end() { if (!this.on || this.busy || ++this.n % 5) return; const gl = this.gl; this.s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!this.s) return; gl.flush(); this.busy = true; this.t = this.t0; this.ch.port2.postMessage(0); }
  poll() { const gl = this.gl, r = gl.clientWaitSync(this.s, 0, 0), now = performance.now(); if (r === gl.ALREADY_SIGNALED || r === gl.CONDITION_SATISFIED) { this.ms = now - this.t; } else if (r !== gl.WAIT_FAILED && now - this.t < 250) { if (now - this.t < 40) this.ch.port2.postMessage(0); else setTimeout(() => this.poll(), 4); return; } gl.deleteSync(this.s); this.busy = false; }
}
