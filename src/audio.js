// Звуки и музыка синтезируются на лету.
let A, out, noise, on = true, mus = true, timer, step = 0, nextT = 0, mood = 0; const last = {};
export function init() {
  if (A) { if (A.state !== 'running') A.resume().catch(() => {}); return; }
  try {
    A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.gain.value = on ? .5 : 0;
    const comp = A.createDynamicsCompressor(); out.connect(comp); comp.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextT = A.currentTime + .1; timer = setInterval(music, 90);
  } catch (e) { A = null; }
}
export const setOn = v => { on = v; if (A) out.gain.value = v ? .5 : 0; };
export const setMus = v => { mus = v; };
export const setMood = m => { mood = m; };
export const sleep = v => { if (A) (v ? A.suspend() : A.resume()).catch(() => {}); };
function tone(f, f2, t, v, type = 'triangle', at = A.currentTime) {
  const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), at + t);
  g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + t); o.connect(g); g.connect(out); o.start(at); o.stop(at + t + .02);
}
function hiss(f, f2, t, v, at = A.currentTime, type = 'lowpass') {
  const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(f2, at + t);
  g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + t); s.connect(b); b.connect(g); g.connect(out); s.start(at, Math.random() * .5); s.stop(at + t + .02);
}
const FX = {
  put: () => { tone(220, 120, .12, .35); hiss(1800, 300, .08, .25); }, no: () => tone(160, 110, .16, .2, 'square'), tap: () => tone(520, 640, .06, .15),
  piston: () => { hiss(3200, 500, .2, .4); tone(150, 60, .16, .5, 'square'); }, spring: () => tone(180, 760, .28, .35, 'sine'), spike: () => hiss(6000, 2500, .09, .16, undefined, 'highpass'),
  arrow: () => hiss(3500, 1200, .07, .1, undefined, 'bandpass'), cannon: () => { tone(130, 40, .28, .5); hiss(1200, 120, .25, .4); }, boom: () => { tone(110, 28, .5, .7); hiss(2200, 80, .55, .7); },
  zap: () => { tone(1400, 200, .14, .12, 'sawtooth'); hiss(8000, 3000, .1, .14, undefined, 'highpass'); }, hit: () => tone(240, 110, .07, .16, 'square'), die: () => tone(420, 90, .16, .2, 'triangle'),
  fall: () => tone(900, 130, .75, .17, 'sine'), coin: () => { tone(990, 990, .07, .12, 'square'); tone(1480, 1480, .14, .1, 'square', A.currentTime + .06); }, crash: () => { hiss(1500, 200, .3, .45); tone(100, 50, .2, .3, 'square'); },
  hurt: () => { tone(200, 70, .4, .5, 'sawtooth'); hiss(700, 100, .3, .4); }, horn: () => { [196, 294].forEach((f, i) => tone(f, f, .5, .2, 'sawtooth', A.currentTime + i * .22)); },
  splash: () => { hiss(900, 3200, .35, .3, undefined, 'bandpass'); tone(300, 90, .2, .12, 'sine'); }, clank: () => tone(320, 200, .06, .12, 'square'), fire: () => hiss(900, 300, .4, .22),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .3, .2, 'triangle', A.currentTime + i * .11)), lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * .97, .4, .22, 'triangle', A.currentTime + i * .2)), up: () => [440, 660, 880].forEach((f, i) => tone(f, f, .13, .18, 'triangle', A.currentTime + i * .06)),
};
export function sfx(n) { if (!A || !on || A.state !== 'running') return; const t = performance.now(); if (t - (last[n] || 0) < 55) return; last[n] = t; FX[n](); }
const ROOTS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]], PAT = [0, 2, 1, 2, 0, 1, 2, 1];
function music() {
  if (!on || !mus || A.state !== 'running') { nextT = A.currentTime + .1; return; }
  if (nextT < A.currentTime - .5) nextT = A.currentTime + .05;
  while (nextT < A.currentTime + .25) {
    const ch = ROOTS[(step >> 4) % 4], s = step % 16, d = mood ? .15 : .24;
    if (mood || s % 2 === 0) { const f = ch[PAT[s % 8]] * (s > 11 ? 2 : 1); tone(f * (mood ? 1 : 2), f * (mood ? 1 : 2), mood ? .16 : .7, mood ? .045 : .04, mood ? 'square' : 'sine', nextT); }
    if (s % 8 === 0) tone(ch[0] / 2, ch[0] / 2, d * 6, .1, 'triangle', nextT);
    if (mood) { if (s % 4 === 0) tone(120, 42, .13, .26, 'sine', nextT); if (s % 4 === 2) hiss(7000, 5000, .04, .05, nextT, 'highpass'); if (s % 8 === 4) hiss(2500, 900, .1, .09, nextT); }
    step++; nextT += d;
  }
}
