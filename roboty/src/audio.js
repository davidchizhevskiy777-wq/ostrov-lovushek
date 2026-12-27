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
  put: () => { tone(220, 120, .1, .3, 'square'); hiss(2600, 500, .09, .3); tone(740, 700, .05, .08, 'square', A.currentTime + .05); }, no: () => tone(160, 110, .16, .2, 'square'), tap: () => tone(520, 640, .06, .15),
  grind: () => { hiss(rnd(4200, 6500), 2600, .1, .2, undefined, 'bandpass'); tone(rnd(620, 900), 420, .07, .06, 'sawtooth'); }, hit: () => { tone(260, 90, .1, .3, 'square'); hiss(3200, 500, .12, .35); }, slam: () => { tone(120, 34, .3, .7); hiss(1800, 120, .25, .55); tone(610, 380, .18, .12, 'square'); },
  swing: () => hiss(500, 2400, .16, .3, undefined, 'bandpass'), flip: () => { hiss(4000, 700, .2, .35); tone(140, 420, .16, .3, 'square'); }, stab: () => { hiss(6000, 1500, .1, .35); tone(300, 120, .08, .25, 'square'); }, fire: () => hiss(1100, 350, .22, .26),
  launch: () => { hiss(900, 3600, .3, .3, undefined, 'bandpass'); tone(200, 90, .15, .2, 'sawtooth'); }, shoot: () => { tone(700, 180, .12, .25, 'sawtooth'); hiss(3000, 900, .1, .25); }, boom: () => { tone(110, 28, .5, .7); hiss(2200, 80, .55, .7); }, jet: () => { hiss(500, 2600, .45, .45, undefined, 'bandpass'); tone(90, 210, .4, .25, 'sawtooth'); },
  zap: () => { tone(1500, 160, .2, .16, 'sawtooth'); hiss(8000, 2500, .2, .28, undefined, 'highpass'); tone(90, 60, .25, .3, 'square'); }, fizz: () => hiss(6000, 3000, .08, .12, undefined, 'highpass'), pull: () => tone(95, 105, .14, .16, 'sawtooth'), off: () => { hiss(2600, 200, .35, .5); tone(520, 90, .3, .3, 'square'); [900, 700, 1100].forEach((f, i) => tone(f, f * .8, .06, .1, 'square', A.currentTime + .16 + i * .11)); },
  ram: () => { tone(150, 45, .18, .5, 'square'); hiss(1500, 200, .2, .45); }, rise: () => tone(180, 760, .28, .3, 'sine'), fall: () => tone(900, 110, .9, .25, 'sine'), walls: () => { tone(80, 40, .8, .4, 'sawtooth'); [392, 330].forEach((f, i) => tone(f, f, .3, .2, 'square', A.currentTime + i * .3)); }, count: () => tone(440, 440, .14, .25, 'square'), go: () => { tone(880, 880, .4, .25, 'square'); hiss(700, 2600, .7, .2, undefined, 'bandpass'); }, cheer: () => { hiss(900, 1700, 1.4, .22, undefined, 'bandpass'); hiss(1500, 900, 1.8, .16, undefined, 'bandpass'); },
  screw: () => { hiss(5200, 2600, .05, .18); for (let i = 0; i < 4; i++) tone(190 + i * 26, 170, .035, .16, 'square', A.currentTime + i * .035); tone(980, 720, .07, .1, 'square', A.currentTime + .15); }, clank: () => { tone(330, 90, .16, .4, 'square'); hiss(4200, 600, .16, .4); tone(1180, 900, .2, .08, 'triangle'); }, heavy: () => { tone(96, 26, .5, .95); hiss(1500, 90, .38, .75); tone(430, 160, .28, .22, 'square'); hiss(6500, 2200, .3, .12, A.currentTime + .05, 'highpass'); }, tide: () => hiss(2400, 900, .22, .22, undefined, 'bandpass'), splat: () => { hiss(900, 220, .18, .5); tone(260, 80, .16, .3, 'sine'); }, ice: () => { hiss(9000, 3000, .3, .3, undefined, 'highpass'); [1900, 2500, 1500].forEach((f, i) => tone(f, f * .7, .12, .08, 'triangle', A.currentTime + i * .04)); }, dragon: () => { tone(120, 60, .5, .5, 'sawtooth'); hiss(700, 2200, .4, .5, undefined, 'bandpass'); }, wave: () => { tone(60, 24, .7, .9); hiss(400, 1600, .4, .35, undefined, 'bandpass'); }, rage: () => { tone(70, 180, .9, .6, 'sawtooth'); tone(74, 190, .9, .5, 'square'); }, combo: () => [784, 988, 1319].forEach((f, i) => tone(f, f, .16, .2, 'square', A.currentTime + i * .06)), coin: () => [1319, 1760].forEach((f, i) => tone(f, f, .12, .14, 'square', A.currentTime + i * .07)),
  cannon: () => { tone(140, 34, .35, .8); hiss(1600, 110, .32, .6); }, laser: () => { tone(980, 900, .12, .07, 'sawtooth'); tone(1470, 1380, .12, .04, 'square'); }, freezer: () => hiss(7000, 3800, .2, .16, undefined, 'highpass'), heal: () => [523, 659, 880, 1047].forEach((f, i) => tone(f, f, .2, .16, 'sine', A.currentTime + i * .1)), bubble: () => { tone(220, 880, .4, .25, 'sine'); tone(330, 1320, .4, .12, 'sine'); }, block: () => tone(1100, 700, .12, .14, 'sine'),
  punch: () => { tone(180, 50, .22, .8, 'square'); hiss(1400, 200, .16, .5); tone(260, 900, .3, .2, 'sine'); }, grab: () => { hiss(3000, 700, .12, .4); tone(200, 130, .2, .35, 'square'); }, press: () => { tone(90, 26, .5, .9); hiss(1300, 90, .4, .7); tone(480, 300, .3, .15, 'square'); }, pad: () => tone(160, 900, .35, .4, 'sine'), bump: () => { tone(700, 1100, .1, .3, 'square'); tone(1100, 700, .12, .2, 'square', A.currentTime + .07); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .26, .2, 'square', A.currentTime + i * .12)), lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * .97, .4, .22, 'triangle', A.currentTime + i * .2)),
};
const rnd = (a, b) => a + Math.random() * (b - a);
export function sfx(n) { if (!A || !on || A.state !== 'running') return; const t = performance.now(); if (t - (last[n] || 0) < (n === 'grind' || 'fire pull laser freezer block tide'.includes(n) ? 95 : 55)) return; last[n] = t; FX[n](); }
const ROOTS = [82.4, 82.4, 98, 73.4], RIFF = [0, 0, 12, 0, 7, 0, 10, 0, 0, 0, 12, 0, 15, 12, 10, 7], LEAD = [12, null, 15, null, 17, null, 15, 12, null, 10, null, 12, null, null, 7, null];
function music() {
  if (!on || !mus || A.state !== 'running') { nextT = A.currentTime + .1; return; }
  if (nextT < A.currentTime - .5) nextT = A.currentTime + .05;
  while (nextT < A.currentTime + .25) {
    const boss = mood === 2, r = (boss ? [73.4, 77.8, 69.3, 82.4] : ROOTS)[(step >> 4) % 4], s = step % 16, d = boss ? .104 : mood ? .118 : .17, n = k => r * 2 ** (k / 12);
    if (mood || s % 2 === 0) tone(n(RIFF[s]), n(RIFF[s]), d * .9, mood ? .09 : .06, mood ? 'sawtooth' : 'triangle', nextT);
    if (s % 8 === 0 || mood && s === 10) tone(130, 40, .15, .32, 'sine', nextT); if (s % 8 === 4) hiss(2600, 900, .11, mood ? .12 : .05, nextT); if (mood && s % 2 === 0) hiss(8000, 6000, .03, .045, nextT, 'highpass');
    const l = LEAD[s]; if (l !== null && (step >> 6) % 2 === 1) tone(n(l + 24), n(l + 24), d * 1.6, .035, 'square', nextT);
    if (boss) { if (s % 4 === 0) tone(110, 30, .17, .42, 'sine', nextT); if (s === 0) for (const k of [0, 7, 12]) tone(n(k + 12), n(k + 12), d * 13, .045, 'sawtooth', nextT); if (s % 16 === 12) hiss(1400, 300, .2, .22, nextT); }
    step++; nextT += d;
  }
}
