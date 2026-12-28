
/* ---------- 20. Призрак лучшего забега ----------
   15 отсчётов в секунду, по шесть чисел Int16; не длиннее четырёх минут (≈ 58 КБ в хранилище) */
const GST = ['ground', 'air', 'wall', 'climb', 'slide', 'roll', 'vault', 'mantle', 'press'], GHZ = 15, GMAX = GHZ * 240, GN = 6;
const Ghost = {
  rec: [], n: 0, data: null, R: null, S: null, mat: null, li: 0,
  begin() { this.rec.length = 0; this.n = 0; this.over = false; if (this.S) { this.S.t = 0; this.S.st = 'ground'; } this.vis(false); this.warm = true; },
  sample() { // пишется из шага физики, по игровому времени
    if (!RUN.on || RUN.done || this.over) return; if (RUN.t * GHZ < this.n) return; if (this.n >= GMAX) { this.over = true; this.rec.length = 0; return; }
    const st = Math.max(0, GST.indexOf(P.st)), n = P.wn[0] > 0 ? 0 : P.wn[0] < 0 ? 1 : P.wn[1] > 0 ? 2 : 3, f = st | n << 4 | (P.slam ? 64 : 0) | (P.dashT > 0 ? 128 : 0) | (P.alive ? 0 : 256); const q = v => clamp(Math.round(v), -32767, 32767);
    this.rec.push(q(P.x * 50), q(P.y * 50), q(P.z * 50), q(angDiff(0, P.yaw) * 10000), q(P.vy * 200), f); this.n++;
  },
  save() { if (this.over || this.n < 30 || Prof.temp) return; const a = new Int16Array(this.rec), b = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode.apply(null, b.subarray(i, i + 4096)); if (LS.set(KEY_G, JSON.stringify({ v: 1, hz: GHZ, t: +RUN.t.toFixed(4), c: Prof.d.char, d: btoa(s) }))) this.data = { hz: GHZ, t: RUN.t, c: Prof.d.char, a }; },
  load() { try { const o = JSON.parse(LS.get(KEY_G) || 'null'); if (!o || o.v !== 1 || typeof o.d !== 'string' || o.d.length > 90000) return; const s = atob(o.d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const a = new Int16Array(b.buffer); if (a.length % GN || a.length < GN * 10) return; this.data = { hz: o.hz > 0 ? o.hz : GHZ, t: o.t, c: CHARS[o.c] ? o.c : 'iskra', a }; } catch (e) { this.data = null; } },
  on() { return !!(this.data && Prof.d.set.ghost); },
  prepare() { // модель строится только если призрак нужен, и освобождается вместе с ним
    if (!this.on()) { this.free(); return; } if (this.R && this.R.char === this.data.c) return; this.free();
    if (!this.mat) this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { uT: U.time }, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vF; varying float vY; void main(){ #include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\n vec3 n=normalize(transformedNormal); vF=pow(1.0-abs(dot(n,normalize(-mvPosition.xyz))),1.6); vY=transformed.y; }', fragmentShader: 'varying float vF; varying float vY; uniform float uT; void main(){ float s=0.8+0.2*sin(vY*90.0-uT*6.0); gl_FragColor=vec4(vec3(0.16,0.85,0.86)*(0.35+vF*1.9)*s,0.16+vF*0.55); }' });
    this.R = createRunner(this.data.c, {}, scene); for (const m of [...this.R.meshes, ...this.R.extra, ...this.R.strips.map(s => s.m)]) { m.material = this.mat; m.castShadow = m.receiveShadow = false; m.layers.set(2); m.renderOrder = 5; } this.S = actor({ m: { T: .3, a: .3, b: .7, e: 0, D: 1, dx: 0, dz: -1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, ax: 0, az: -1, top: -99 } }); showRunner(this.R, false);
  },
  free() { if (this.R) disposeCharacter(this.R); this.R = null; },
  vis(k) { if (this.R) showRunner(this.R, k); },
  tick(dt) {
    if (!this.R || !this.data) return; const A = this.data.a, N = A.length / GN, u = RUN.t * this.data.hz, i = Math.floor(u); if (!RUN.on || RUN.done || i >= N - 1 || !Prof.d.set.ghost) { this.vis(false); return; }
    const f = u - i, a = i * GN, b = a + GN, S = this.S, v = k => A[a + k], w = k => A[b + k], jump_ = Math.hypot(w(0) - v(0), w(2) - v(2)) > 50 * 5; S.ox = S.x; S.oy = S.y; S.oz = S.z; const k = jump_ ? 0 : f, x = lerp(v(0), w(0), k) / 50, y = lerp(v(1), w(1), k) / 50, z = lerp(v(2), w(2), k) / 50, fl = v(5), st = GST[fl & 15] || 'ground';
    if (st !== S.st) { S.st = st; S.t = 0; S.jumped = st === 'air' && v(4) > 1000; } else S.t += dt; S.x = S.ox = x; S.y = S.oy = y; S.z = S.oz = z; S.vx = jump_ ? 0 : (w(0) - v(0)) / 50 * this.data.hz; S.vz = jump_ ? 0 : (w(2) - v(2)) / 50 * this.data.hz; S.vy = v(4) / 200; S.slam = !!(fl & 64); S.dashT = fl & 128 ? .1 : 0; S.alive = !(fl & 256);
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]][fl >> 4 & 3]; S.wn = n; let tx = -n[1], tz = n[0]; if (tx * S.vx + tz * S.vz < 0) { tx = -tx; tz = -tz; } S.wt = [tx, tz]; S.wa = Math.hypot(S.vx, S.vz); S.face = v(3) / 10000; const m = S.m; m.x0 = m.x1 = x; m.z0 = m.z1 = z; m.ax = m.dx = -Math.sin(S.face); m.az = m.dz = -Math.cos(S.face); m.y1 = y; m.T = st === 'mantle' ? .27 : .32;
    /* вблизи призрак тает, чтобы не закрывать дорогу */
    const d = Math.hypot(x - P.x, y - P.y, z - P.z); this.vis(d > 1.6 && d < 160); if (this.warm) { this.warm = false; updateCharacter(this.R, S, .016, 1); for (const s of this.R.strips) s.reset(this.R); } updateCharacter(this.R, S, dt, 1);
  }
};
