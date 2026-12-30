/** Проигрывание забега: фиксированный шаг симуляции, сглаживание, звук и эффекты. Один класс для боя, просмотра, пробы и повтора. */
import type { Actor, Motion } from '../actors/actor';
import type { Defense, InputRun, MapDef } from '../data/types';
import { visualLift } from '../devices/layer';
import { DT, D, DS, H, HDR, PK, Res, Sim, type SimEvent } from '../sim/sim';
import { VOID } from '../sim/terrain';
import type { App } from './app';
import { RunLog, type Half } from './match';
const SEA = -2.3;
export class Playback {
  readonly sim: Sim; readonly prev: Float64Array; readonly log: RunLog; readonly runs: InputRun[] = []; speed = 1; paused = false; ended = false; over = false; starved = false; private queue: InputRun[] = []; private acc = 0; private drop = 0; private wet = false; private lift = 0; private stepA = 0; private tail = 0; motion: Motion = { x: 0, y: 0, z: 0, vx: 0, vz: 0, wx: 0, wz: 0, gnd: true, vy: 0, bal: false, stun: 0, snare: 0, slip: false, slow: false, fall: false, shield: false }; onEvent: ((e: SimEvent) => void) | null = null; onOver: (() => void) | null = null; clock = 0;
  constructor(private app: App, readonly map: MapDef, readonly def: Defense, readonly actor: Actor, private input: (() => [number, number]) | null) {
    this.sim = new Sim(map, def); this.sim.ev = []; this.prev = this.sim.S.slice(); this.log = new RunLog(this.sim); const S = this.sim.S; actor.root.visible = true; actor.place(S[H.X], S[H.Z], S[H.Y], 0); actor.setMood('look'); actor.setGround((x, z) => this.ground(x, z)); this.pose(0);
  }
  private ground(x: number, z: number) { const s = this.sim, c = s.cellAt(x, z), g = c < 0 ? VOID : s.surface(c, x, z); return g <= VOID ? -9 : g + visualLift(s, x, z); }
  /** Очередь записанных команд, чужой забег может поступать частями. */
  feed(r: InputRun[]) { for (const q of r) if (q[0] > 0) this.queue.push([q[0], q[1], q[2]]); }
  get buffered() { let n = 0; for (const q of this.queue) n += q[0]; return n / 60; }
  get S() { return this.sim.S; }
  private command(): [number, number] | null { if (this.input) { const [x, y] = this.input(); let a = Math.round(x * 100), b = Math.round(y * 100); const m = Math.hypot(a, b); if (m > 100) { a = Math.trunc(a * 100 / m); b = Math.trunc(b * 100 / m); } return [a, b]; } const q = this.queue[0]; if (!q) return null; if (--q[0] <= 0) this.queue.shift(); return [q[1], q[2]]; }
  private tick(): boolean {
    const c = this.command(); if (!c) { this.starved = !this.ended; return false; } this.starved = false; const s = this.sim, S = s.S; this.prev.set(S); s.step(c[0] / 100, c[1] / 100); if (S[H.STARTED]) { const l = this.runs[this.runs.length - 1]; if (l && l[1] === c[0] && l[2] === c[1]) l[0]++; else this.runs.push([1, c[0], c[1]]); }
    for (const e of s.ev!) { this.log.event(e); this.feedback(e); this.onEvent?.(e); } s.ev!.length = 0; return true;
  }
  update(dt: number) {
    const s = this.sim, S = s.S; let d = this.paused ? 0 : dt * this.speed; this.clock += d;
    if (!this.paused) { if (!S[H.RESULT]) { this.acc = Math.min(.2, this.acc + d); while (this.acc >= DT && !S[H.RESULT]) { if (!this.tick()) { this.acc = Math.min(this.acc, DT * .999); break; } this.acc -= DT; } if (S[H.RESULT]) { this.acc = DT; this.prev.set(S); this.finish(); } } else if (!this.over) { this.tail += dt; if (this.tail > 1.35) { this.over = true; this.onOver?.(); } } }
    const live = !this.starved; if (!live) d = 0; this.pose(d); this.app.layer.update(this.paused ? 0 : d, s, this.prev, Math.min(1, this.acc / DT), this.app.set.calm);
  }
  /** Досрочное завершение просмотра: оставшиеся команды проигрываются без показа. */
  skip() { while (!this.sim.S[H.RESULT] && this.tick()) { /* до результата */ } if (this.sim.S[H.RESULT]) { this.prev.set(this.sim.S); this.over = true; this.onOver?.(); return true; } return false; }
  half(): Half { return this.log.half(this.runs.map(r => [...r] as InputRun)); }
  private finish() { const r = this.sim.S[H.RESULT]; this.actor.setMood(r === Res.Finish ? 'win' : 'lose'); if (r === Res.Finish) { this.app.fx.confetti(this.sim.S[H.X], this.sim.S[H.Z] + .8, this.sim.S[H.Y], 46); } }
  private pose(dt: number) {
    const s = this.sim, S = s.S, P0 = this.prev, a = Math.min(1, this.acc / DT), jump = Math.hypot(S[H.X] - P0[H.X], S[H.Y] - P0[H.Y]) > .5, L = (k: number) => jump ? S[k] : P0[k] + (S[k] - P0[k]) * a, m = this.motion, x = L(H.X), z = L(H.Y); let y = L(H.Z);
    const f = S[H.FALL] > 0; if (f) { this.drop += dt; const h = y - 1.6 * this.drop - 9 * this.drop * this.drop; if (h < SEA && !this.wet) { this.wet = true; this.app.fx.splash(x, SEA, z); this.app.sound.play('splat', .5); } y = Math.max(h, SEA - 1.2); this.actor.root.visible = h > SEA - .9; } else { if (this.drop) this.actor.root.visible = true; this.drop = 0; this.wet = false; }
    const want = S[H.GND] && !f ? visualLift(s, x, z) : 0; this.lift += (want - this.lift) * (dt > 0 ? 1 - Math.exp(-16 * dt) : 1); m.x = x; m.z = z; m.y = y + this.lift; m.vx = S[H.VX] + S[H.EX]; m.vz = S[H.VY] + S[H.EY]; m.wx = S[H.VX]; m.wz = S[H.VY]; m.gnd = !!S[H.GND] && !f; m.vy = S[H.VZ]; m.bal = !!S[H.BAL]; m.stun = S[H.STUN]; m.snare = S[H.SNARE]; m.fall = f; m.shield = S[H.INV] > 0 && S[H.TICK] > 0 && !S[H.RESULT]; const c = s.cellAt(x, z); m.slip = S[H.SKID] > 0 || c >= 0 && s.ice[c] === 1 && !!S[H.GND]; m.slow = S[H.TAR] > 0 || S[H.SNOW] > 0;
    if (!this.sim.S[H.RESULT] && this.actor.mood !== 'play' && S[H.STARTED]) this.actor.setMood('play'); this.actor.still = this.app.set.calm && !S[H.STARTED]; this.actor.update(dt, m);
    const v = Math.hypot(m.wx, m.wz); if (m.gnd && v > .4) { this.stepA += v * dt; if (this.stepA > .47) { this.stepA = 0; this.app.sound.play('step', Math.min(1, v / 2.9)); if (v > 2.2) this.app.fx.puff(x, y, z, 1, m.slip ? '#DDF6FF' : '#F2F7DA', .35, .05, .5); } }
  }
  private feedback(e: SimEvent) {
    const A = this.app, s = A.sound, f = A.fx, S = this.sim.S, t = e.d >= 0 ? this.sim.parts[e.d].type : '', near = Math.max(.18, 1 - Math.hypot(e.x - S[H.X], e.y - S[H.Y]) / 13), x = e.x, y = e.z, z = e.y; A.layer.event(e, this.sim);
    switch (e.k) {
      case 'start': s.play('start', .7); break; case 'hit': s.play('hit'); f.puff(x, y + .5, z, 7, '#FF8A7D', 1.6, .08, 1.4); f.ring(x, y, z, .7, '#FF4C40', .35); if (!A.set.calm) A.stage.rig.shake = 1; this.actor.on('hit', e.v); break;
      case 'push': this.actor.on('push', e.v, S[H.EX], S[H.EY]); f.puff(x, y + .3, z, 5, '#FFFFFF', 1.5, .08); break; case 'boing': s.play('boing', near); f.puff(x, y + .3, z, 4, '#FFE28A', 1.2); break; case 'fall': s.play('fall'); this.actor.on('fall'); break; case 'respawn': s.play('respawn'); this.actor.on('respawn'); f.ring(x, y, z, .8, '#9BE9FF', .5); break;
      case 'land': s.play('land', Math.min(1, e.v / 6)); this.actor.on('land', e.v); f.puff(x, y, z, 6, '#EFF6D8', 1.3, .07, .4); break; case 'soft': s.play('land', .4); this.actor.on('soft'); break; case 'launch': s.play('launch'); this.actor.on('launch'); f.puff(x, y, z, 6, '#FFFFFF', 1.2); f.ring(x, y, z, .6, '#FFFFFF', .4); break;
      case 'fire': if (t === 'gust' || t === 'fan') { s.play('air', near); f.puff(x, y, z, 5, '#FFFFFF', 1.4); } else { s.play(t === 'cannon' || t === 'mortar' || t === 'roller' ? 'cannon' : 'dart', near * (t === 'dart' || t === 'tracker' ? .9 : .7)); if (e.v !== PK.Ball) f.puff(x, y, z, t === 'cannon' || t === 'mortar' ? 6 : 2, '#FFFFFF', .9, .07); } break;
      case 'aim': s.play('aim', near); break; case 'boom': s.play('boom', near); f.ring(x, y, z, e.v || 1, '#FF7A3D', .4); f.puff(x, y, z, 12, '#FFD9A8', 2.2, .13, 1.6); f.chips(x, y, z, 6, ['#D79656', '#90DE46'], 2); if (!A.set.calm && near > .7) A.stage.rig.shake = .6; break; case 'splat': s.play('splat', near); f.puff(x, y, z, 8, '#FF9EC4', 1.6, .09); break; case 'puff': s.play('puff', near * .7); f.puff(x, y, z, 4, '#FFFFFF', 1, .06); break; case 'ding': s.play('ding', near * .8); break;
      case 'strike': if (t === 'steam') { s.play('steam', near); f.puff(x, y, z, 9, '#FFFFFF', .8, .12, 3); } else if (t === 'spikes') s.play('spikes', near); else { s.play('strike', near); f.puff(x, y, z, 5, '#FFF0D8', 1.4); } break; case 'shove': case 'poke': case 'thud': s.play(t === 'piston' || e.k === 'shove' ? 'piston' : 'strike', near * .8); break; case 'open': case 'shut': s.play('open', near * .7); break; case 'gone': s.play('crack', near); f.chips(x, y, z, 8, ['#D79656', '#B67542', '#90DE46'], 1.6); break; case 'break': s.play('crack', near); f.chips(x, y + .4, z, 12, ['#E2A867', '#C98945', '#F3C88F'], 2.6, .13); break;
      case 'fuse': s.play('fuse', near); break; case 'crack': s.play('crack', near * .7); f.chips(x, y, z, 3, ['#D79656', '#B67542'], 1); break; case 'snare': s.play('snare'); break; case 'sticky': s.play('splat', .5); break; case 'press': s.play('press', near); break; case 'signal': s.play('signal', near); break; case 'back': f.puff(x, y, z, 5, '#E9F6D2', .8); break; case 'finish': s.play('win'); break; case 'dead': case 'timeout': s.play('lose', .8); break;
    }
  }
}
void D; void DS; void HDR;
