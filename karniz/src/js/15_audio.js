
/* ---------- 15. Звук: только Web Audio, без файлов. Четыре громкости: общая, окружение, персонаж, интерфейс ---------- */
const Snd = {
  ctx: null,
  init() { // вызывается только из обработчика нажатия
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.resume) this.ctx.resume().catch(() => 0); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(), m = this.master = c.createGain(), cmp = c.createDynamicsCompressor(); m.gain.value = 0; cmp.threshold.value = -14; cmp.ratio.value = 5; m.connect(cmp); cmp.connect(c.destination); this.bus = {}; for (const k of ['env', 'chr', 'ui']) { const g = c.createGain(); g.connect(m); this.bus[k] = g; }
      const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const br = this.brown = c.createBuffer(1, n, c.sampleRate), e = br.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q = (q + .02 * (Math.random() * 2 - 1)) / 1.02; e[i] = q * 3.2; } for (let i = 0; i < 2000; i++) { const k = i / 2000; e[i] = e[i] * k + e[n - 2000 + i] * (1 - k); }
      /* постоянные слои создаются один раз: ветер, подкат, гул города, шоссе, вода залива */
      const loop = (buf, bus, type, f, q2) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q2; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus[bus]); s.start(0, Math.random()); return { fl, g }; };
      this.w1 = loop(b, 'env', 'bandpass', 320, .6); this.w2 = loop(b, 'env', 'bandpass', 1500, 2.4); this.sl = loop(b, 'chr', 'bandpass', 2100, .8); this.city = loop(br, 'env', 'lowpass', 190, .4); this.road = loop(br, 'env', 'bandpass', 430, .5); this.sea = loop(b, 'env', 'lowpass', 520, .3);
      this.vol(); if (c.resume) c.resume().catch(() => 0);
    } catch (e) { this.ctx = null; }
  },
  get S() { return Prof.d.set; },
  vol() { if (!this.ctx) return; const t = this.ctx.currentTime, s = this.S; this.master.gain.setTargetAtTime(s.mute ? 0 : s.vol, t, .02); this.bus.env.gain.setTargetAtTime(s.vEnv, t, .02); this.bus.chr.gain.setTargetAtTime(s.vChar, t, .02); this.bus.ui.gain.setTargetAtTime(s.vUi, t, .02); },
  sleep(on) { if (!this.ctx) return; if (on) this.ctx.suspend && this.ctx.suspend().catch(() => 0); else if (this.ctx.resume) this.ctx.resume().catch(() => 0); },
  get live() { return this.ctx && this.ctx.state === 'running' && !this.S.mute; },
  n(type, f0, f1, q, vol, dur, delay = 0, att = .002, bus = 'chr') { // шумовой всплеск
    if (!this.live) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(fl); fl.connect(g); g.connect(this.bus[bus]); s.start(t, Math.random() * 1.6, dur + .05);
  },
  o(type, f0, f1, vol, dur, delay = 0, bus = 'chr') { if (!this.live) return; const c = this.ctx, t = c.currentTime + delay, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(g); g.connect(this.bus[bus]); s.start(t); s.stop(t + dur + .03); },
  /* wet 0..1: влажный бетон звучит глуше и со шлепком */
  step(surf, v, wet = 0) { const k = .1 + v * .012, r = rnd(.88, 1.14); this.n('bandpass', (1500 - wet * 700) * r, 500, .8, k * 1.2, .05); this.o('sine', 130 * r, 55, k * 1.5, .07); if (wet > .3) { this.n('highpass', 2600 * r, 4200, .6, k * .5 * wet, .07, .008); this.n('bandpass', 620 * r, 300, 2, k * .7 * wet, .06); } if (surf === 'm' || surf === 'a') { this.o('triangle', 620 * r, 540 * r, k * .5, .16); this.n('bandpass', 3400 * r, 2600, 6, k * .8, .08); } if (surf === 'w') this.o('triangle', 210 * r, 150, k * .9, .08); if (surf === 'g') this.o('sine', 1700 * r, 1500, k * .22, .1); },
  splash(k) { this.n('highpass', 1400, 3800, .5, .26 * k, .3); this.n('bandpass', 900, 300, 1.2, .3 * k, .16); for (let i = 0; i < 4; i++) this.o('sine', rnd(700, 1500), rnd(1600, 2600), .025 * k, .05, rnd(.05, .28)); },
  land(imp, surf) { const k = sat(imp / 34); this.o('sine', 150, 36, .25 + k * .75, .13 + k * .16); this.n('lowpass', 900 + k * 900, 120, .7, .22 + k * .5, .1 + k * .14); if (surf === 'm') { this.o('triangle', 260, 214, .16 * k + .05, .4); this.o('triangle', 417, 388, .1 * k, .3); } },
  kick() { this.n('highpass', 2600, 1200, .9, .5, .045); this.o('square', 420, 110, .12, .06); this.o('sine', 200, 60, .5, .11); this.n('bandpass', 700, 1900, 1.1, .22, .22, .02, .05); },
  vault() { this.n('highpass', 3200, 1800, .8, .3, .035); this.o('triangle', 330, 190, .2, .08); this.n('bandpass', 500, 1500, 1, .24, .24, .02, .07); },
  grab() { this.n('bandpass', 1900, 900, 1, .32, .06); this.o('sine', 170, 90, .32, .07); this.n('bandpass', 700, 1100, .8, .15, .16, .07, .04); },
  roll() { for (let i = 0; i < 3; i++) { this.n('lowpass', 800, 200, .7, .3 - i * .06, .1, i * .085); this.o('sine', 110, 50, .26, .08, i * .085); } this.n('bandpass', 1200, 500, .7, .13, .32, .02, .08); },
  perfect() { this.o('sine', 880, 1320, .12, .22); this.o('triangle', 1320, 1760, .06, .3, .05); },
  jump() { this.n('bandpass', 500, 1300, .9, .15, .15, 0, .03); this.o('sine', 150, 80, .22, .06); },
  whoosh(k = 1) { this.n('bandpass', 420, 2100, .9, .36 * k, .3, 0, .07); }, slam() { this.n('bandpass', 2300, 380, 1.1, .32, .28, 0, .02); },
  boing(k) { this.o('triangle', 120, 330, .4, .22); this.o('sine', 88, 210, .5, .3); this.n('lowpass', 1500, 300, .8, .3 * k, .12); }, creak() { this.o('sawtooth', 190, 120, .07, .09); this.n('lowpass', 700, 240, .8, .3, .09); },
  hurt() { this.o('sine', 90, 30, .9, .3); this.n('lowpass', 500, 80, .7, .6, .26); },
  zap() { for (let i = 0; i < 3; i++) this.n('bandpass', rnd(2600, 5200), rnd(1500, 3000), 5, .22, .05, i * .035); this.o('sawtooth', 1400, 200, .05, .09); },
  /* интерфейс */
  chord(a, gap, v, d, tp = 'triangle') { a.forEach((f, i) => { this.o(tp, f, f, v, d, i * gap, 'ui'); this.o('sine', f * 2, f * 2, v * .4, d * 1.2, i * gap, 'ui'); }); },
  cp() { this.chord([523, 659, 784], .07, .16, .32); }, fin() { this.chord([392, 523, 659, 784, 1046], .11, .18, .7); }, record() { this.chord([523, 659, 784, 1046, 1318, 1568], .09, .17, .8); }, level() { this.chord([440, 554, 659, 880], .085, .17, .55); }, task() { this.chord([659, 880], .09, .15, .35); },
  coin(i = 0) { this.o('sine', 1245 + i * 60, 1245 + i * 60, .10, .09, 0, 'ui'); this.o('sine', 1865 + i * 60, 1865 + i * 60, .09, .22, .06, 'ui'); }, buy() { this.coin(); this.coin(3); this.n('highpass', 3000, 5200, .7, .10, .22, .08, .01, 'ui'); this.chord([587, 880], .08, .12, .4); }, unlock() { this.chord([392, 494, 587, 784, 988], .10, .16, .9); this.n('bandpass', 400, 3000, .7, .16, .7, 0, .3, 'ui'); },
  ui(k = 0) { if (k === 1) { this.o('sine', 520, 380, .10, .07, 0, 'ui'); } else if (k === 2) { this.o('square', 170, 120, .05, .12, 0, 'ui'); this.o('square', 150, 110, .05, .14, .09, 'ui'); } else { this.o('sine', 760, 980, .09, .06, 0, 'ui'); this.n('highpass', 4200, 5200, .7, .05, .03, 0, .002, 'ui'); } },
  far: 4,
  tick(dt, sp, act) { // act: 1 — забег, 0 — меню, −1 — пауза
    const c = this.ctx; if (!c || !this.w1 || c.state !== 'running') return; const run = act > 0, k = run ? sat((sp - 3) / 20) : .06, t = c.currentTime, q = act < 0 ? .25 : 1, y = camera.position.y, wet = sat((camera.position.x > 24 ? .6 : .25) + (60 - y) * .006);
    this.w1.g.gain.setTargetAtTime((k * k * .42 + .02) * q, t, .09); this.w1.fl.frequency.setTargetAtTime(260 + k * 620, t, .1); this.w2.g.gain.setTargetAtTime(k * k * k * .17 * q, t, .09); this.w2.fl.frequency.setTargetAtTime(1000 + k * 1500 + Math.sin(t * 2.3) * 160, t, .12);
    this.sl.g.gain.setTargetAtTime(run && P.st === 'slide' ? .13 + k * .1 : run && P.st === 'wall' ? .05 : 0, t, .025); this.city.g.gain.setTargetAtTime(.30 * q, t, .3); this.road.g.gain.setTargetAtTime((.10 + .04 * Math.sin(t * .31) + .03 * Math.sin(t * .83)) * q, t, .4); this.sea.g.gain.setTargetAtTime(wet * (.030 + .022 * Math.sin(t * .55) + .012 * Math.sin(t * 1.27)) * q, t, .3);
    if (act >= 0 && (this.far -= dt) < 0) { this.far = rnd(5, 13); const r = Math.random(); if (r < .4) { const f = rnd(270, 420); this.o('triangle', f, f, .018, .4, 0, 'env'); this.o('triangle', f * 1.25, f * 1.25, .013, .4, 0, 'env'); } else if (r < .8) for (let i = 0; i < 3; i++) this.o('sine', rnd(1500, 1900), rnd(950, 1200), .014, .18, i * .24, 'env'); else { this.o('sawtooth', 92, 90, .020, 1.5, 0, 'env'); this.o('sine', 138, 136, .03, 1.5, 0, 'env'); } }
  }
};
