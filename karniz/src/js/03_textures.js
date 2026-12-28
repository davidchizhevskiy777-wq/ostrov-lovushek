
/* ---------- 03. Процедурные текстуры: всё рисуется кодом при запуске ---------- */
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/* Бесшовный fbm-шум, 0..1 */
function noiseField(n, per, oct, seed, gain = 0.5) {
  const out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const p = per << o; if (p > n) break;
    const R = mulberry(seed + o * 977), g = new Float32Array(p * p);
    for (let i = 0; i < g.length; i++) g[i] = R();
    const xi = new Int32Array(n), xj = new Int32Array(n), xf = new Float32Array(n);
    for (let x = 0; x < n; x++) { const u = x / n * p, i = Math.floor(u), t = u - i; xi[x] = i; xj[x] = (i + 1) % p; xf[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < n; y++) {
      const a = xi[y] * p, b = xj[y] * p, f = xf[y];
      for (let x = 0; x < n; x++) {
        const i = xi[x], j = xj[x], t = xf[x];
        const u = g[a + i] + (g[a + j] - g[a + i]) * t, v = g[b + i] + (g[b + j] - g[b + i]) * t;
        out[y * n + x] += (u + (v - u) * f) * amp;
      }
    }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/* Общая шумовая текстура. Её читают и шейдеры, и процессор (форма луж), поэтому результат совпадает:
   R — крупный fbm, G — средний fbm, B — одна октава (32 ячейки на плитку), A — «клубы» для облаков */
const NT = { n: 256, d: null, u: { value: null } };
function buildNoise() {
  const n = NT.n, A = noiseField(n, 5, 6, 501), B = noiseField(n, 24, 4, 502), C = noiseField(n, 32, 1, 503), D = noiseField(n, 6, 6, 504, .58), d = NT.d = new Uint8Array(n * n * 4), st = v => sat((v - .5) * 1.9 + .5) * 255;
  for (let i = 0; i < n * n; i++) { d[i * 4] = st(A[i]); d[i * 4 + 1] = st(B[i]); d[i * 4 + 2] = C[i] * 255; d[i * 4 + 3] = sat(1 - Math.abs(D[i] - .5) * 5.2) * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; NT.u.value = t;
}
/* та же билинейная выборка, что делает видеокарта */
function ntex(ch, u, v) {
  const n = NT.n, d = NT.d, x = u * n - .5, y = v * n - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, m = n - 1, a = x0 & m, b = x0 + 1 & m, c = (y0 & m) * n, e = (y0 + 1 & m) * n;
  return ((d[(c + a) * 4 + ch] * (1 - fx) + d[(c + b) * 4 + ch] * fx) * (1 - fy) + (d[(e + a) * 4 + ch] * (1 - fx) + d[(e + b) * 4 + ch] * fx) * fy) / 255;
}
function toTex(c, o = {}) {
  if (TOUCH && c.width > 1023 && !o.keep) { const k = cv(c.width / 2, c.height / 2), g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, k.width, k.height); c = k; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = MAXANI; t.onUpdate = () => { t.onUpdate = null; if (!o.live) c.width = c.height = 1; }; // копия в видеопамяти есть, холст больше не нужен
  return t;
}
/* Набор: c — цвет, o — ORM (G шероховатость, B металл), b — рельеф, e — свечение */
class TexSet {
  constructor(n, emissive) {
    this.n = n; this.cc = cv(n, n); this.oc = cv(n, n); this.bc = cv(n, n);
    this.c = this.cc.getContext('2d'); this.o = this.oc.getContext('2d'); this.b = this.bc.getContext('2d');
    if (emissive) { this.ec = cv(n, n); this.e = this.ec.getContext('2d'); this.e.fillStyle = '#000'; this.e.fillRect(0, 0, n, n); }
  }
  px(fn) { // fn(i,x,y,p): p = r,g,b (0..255), rough, metal, height (0..1)
    const n = this.n, A = this.c.createImageData(n, n), B = this.o.createImageData(n, n), C = this.b.createImageData(n, n), p = new Float32Array(6);
    for (let y = 0, i = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, i++, k += 4) {
      fn(i, x, y, p);
      A.data[k] = p[0]; A.data[k + 1] = p[1]; A.data[k + 2] = p[2]; A.data[k + 3] = 255;
      B.data[k] = 255; B.data[k + 1] = p[3] * 255; B.data[k + 2] = p[4] * 255; B.data[k + 3] = 255;
      C.data[k] = C.data[k + 1] = C.data[k + 2] = p[5] * 255; C.data[k + 3] = 255;
    }
    this.c.putImageData(A, 0, 0); this.o.putImageData(B, 0, 0); this.b.putImageData(C, 0, 0);
  }
  rect(x, y, w, h, col, rough, metal, height) {
    if (col) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); }
    if (rough != null) { this.o.fillStyle = `rgb(255,${rough * 255 | 0},${metal * 255 | 0})`; this.o.fillRect(x, y, w, h); }
    if (height != null) { const v = height * 255 | 0; this.b.fillStyle = `rgb(${v},${v},${v})`; this.b.fillRect(x, y, w, h); }
  }
  dot(x, y, r, col, rough, metal, height) { // болт, заклёпка: блик сверху, тень снизу
    const f = (g, s) => { g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    f(this.c, col); this.c.fillStyle = 'rgba(255,255,255,.35)'; this.c.beginPath(); this.c.arc(x - r * .25, y - r * .3, r * .45, 0, TAU); this.c.fill();
    if (rough != null) f(this.o, `rgb(255,${rough * 255 | 0},${metal * 255 | 0})`); f(this.b, `rgb(${height * 255 | 0},${height * 255 | 0},${height * 255 | 0})`);
  }
  crack(R, x, y, len, w, col) { let a = R() * TAU; for (const c of [this.c, this.b]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(x, y); } for (let j = 0; j < len; j++) { a += (R() - .5) * 1.2; x += Math.cos(a) * 9; y += Math.sin(a) * 9; this.c.lineTo(x, y); this.b.lineTo(x, y); if (R() < .1) { const b = a + (R() < .5 ? 1 : -1); this.c.lineTo(x + Math.cos(b) * 22, y + Math.sin(b) * 22); this.c.moveTo(x, y); } } this.c.stroke(); this.b.stroke(); }
}
const M = {}, META = {};   // материалы и масштаб их развёртки (в метрах)

/* Погода в мировых координатах: влажные участки крыш, потёки на стенах, износ и ржавчина на металле.
   Рисунок привязан к миру, поэтому плитка текстуры не повторяется на глаз */
const WXU = { time: { value: 0 } };
function weather(m, o) {
  m.customProgramCacheKey = () => 'wx' + JSON.stringify(o);
  m.onBeforeCompile = s => {
    s.uniforms.uNT = NT.u; s.uniforms.uTime = WXU.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 kw = vec4(transformed,1.0); vec3 kn = objectNormal;
      #ifdef USE_INSTANCING
        kw = instanceMatrix*kw; kn = mat3(instanceMatrix)*kn;
      #endif
      vWP = (modelMatrix*kw).xyz; vWN = mat3(modelMatrix)*kn;`);
    let head = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNT; uniform float uTime; float kHash(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }\n', body = 'vec2 kU = abs(vWN.y)>0.5 ? vWP.xz : vec2(vWP.x+vWP.z,vWP.y);\nfloat kWet = 0.0;\n', nrm = '', emi = '';
    if (o.wet) {
      body += `{ float a=texture2D(uNT,vWP.xz*0.0131).r, b=texture2D(uNT,vWP.xz*0.067+0.37).g, c=texture2D(uNT,vWP.xz*0.27).r; float up=step(0.5,vWN.y);
        kWet = smoothstep(0.52,0.70,a*0.80+b*0.34)*up; float damp = smoothstep(0.38,0.62,a*0.80+b*0.34)*up;
        diffuseColor.rgb *= (0.80+0.42*c)*mix(vec3(1.0),vec3(0.60,0.63,0.68),damp*0.75);
        roughnessFactor = mix(clamp(roughnessFactor*(0.90+0.2*b),0.0,1.0), 0.13+0.10*c, kWet*0.86); }\n`;
      nrm += 'normal = normalize(mix(normal,nonPerturbedNormal,kWet*0.78));\n';
    }
    if (o.streak) body += `if(abs(vWN.y)<0.5){ float s1=texture2D(uNT,vec2(kU.x*0.21,vWP.y*0.011)).g, s2=texture2D(uNT,vec2(kU.x*0.052,vWP.y*0.031)).r; float s=smoothstep(0.52,0.86,s1*0.62+s2*0.42); diffuseColor.rgb *= mix(1.0,${(1 - o.streak).toFixed(2)},s)*(0.94+0.14*s2); } else { diffuseColor.rgb *= 0.86+0.26*texture2D(uNT,vWP.xz*0.17).g; }\n`;
    if (o.wear) body += `{ float a=texture2D(uNT,kU*0.23).g, b=texture2D(uNT,kU*0.71+0.21).r; diffuseColor.rgb *= 0.84+0.30*a; roughnessFactor = clamp(roughnessFactor+(b-0.5)*0.34,0.08,1.0);
        ${o.rust ? `float r=smoothstep(0.66,0.90,a*0.55+b*0.5)*${o.rust.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.30,0.135,0.062)*(0.6+0.8*b),r); roughnessFactor = mix(roughnessFactor,0.88,r); metalnessFactor *= 1.0-r;` : ''} }\n`;
    if (o.win) emi += `{ vec2 c = floor(vMapUv*vec2(${o.win[0].toFixed(1)},${o.win[1].toFixed(1)})); float sd = dot(floor(vColor.rgb*40.0+0.5),vec3(3.0,7.0,13.0)), h = kHash(c+sd), k = kHash(c.yx+sd+floor(uTime*0.013+h*9.0));
        float on = step(${(1 - o.win[2]).toFixed(3)},k); vec3 tint = mix(vec3(1.0,0.60,0.30),vec3(1.0,0.80,0.58),fract(h*31.0)); if(h>0.86) tint = vec3(0.62,0.80,1.0); vec2 q = fract(vMapUv*vec2(${o.win[0].toFixed(1)},${o.win[1].toFixed(1)})); float seg = floor(q.x*7.0), lamp = exp(-dot((q-vec2(0.30+0.4*fract(h*17.0),0.74))*vec2(2.6,3.4),(q-vec2(0.30+0.4*fract(h*17.0),0.74))*vec2(2.6,3.4))*2.2);
        float room = (0.16+0.34*q.y+0.95*lamp)*mix(1.0,0.34,step(q.y,0.27+0.17*kHash(vec2(seg,floor(h*90.0))))); totalEmissiveRadiance *= on*tint*tint*mix(0.45,1.25,fract(h*57.0))*room; }\n`;
    if (o.glow) emi += 'totalEmissiveRadiance *= vColor.rgb;\n';
    if (o.neon) emi += '{ float ph = kHash(floor(vWP.xz*0.35)); float f = 0.80+0.20*sin(uTime*(1.6+ph*2.2)+ph*40.0); float b = step(0.985,kHash(vec2(floor(uTime*11.0),floor(ph*90.0))))*step(0.72,ph); totalEmissiveRadiance *= vColor.rgb*f*(1.0-b*0.75); }\n';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + body).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nrm).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emi);
  };
  return m;
}
function std(name, tile, S, o = {}) {
  const { wx, ...p } = o, m = new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  m.name = name;
  if (S) {
    m.map = toTex(S.cc, { srgb: true });
    const orm = toTex(S.oc); m.roughnessMap = orm; m.metalnessMap = orm; m.roughness = o.roughness ?? 1; m.metalness = o.metalness ?? 1;
    if (!o.normalMap && o.bumpScale !== 0) { m.bumpMap = toTex(S.bc); m.bumpScale = o.bumpScale ?? 1; }
    if (S.ec) { m.emissiveMap = toTex(S.ec, { srgb: true }); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = o.emissiveIntensity ?? 1; }
  }
  if (wx) weather(m, wx); M[name] = m; META[name] = tile; return m;
}

function buildTextures() {
  const R = mulberry(77), rr = (a, b) => a + (b - a) * R();

  /* --- Битум: рулонные швы с наплывом, гравийная посыпка, заплатки, трещины --- */
  {
    const n = 1024, S = new TexSet(n), A = noiseField(n, 4, 7, 1), B = noiseField(n, 170, 2, 2), D = noiseField(n, 16, 5, 9);
    S.px((i, x, y, p) => {
      const st = B[i] > .74 ? 26 : B[i] < .24 ? -20 : 0, g = 86 + (A[i] - .5) * 54 + (B[i] - .5) * 46 + (D[i] - .5) * 30 + st;
      p[0] = g * 1.0; p[1] = g * .985; p[2] = g * .985; p[3] = .88 + (B[i] - .5) * .2; p[4] = 0; p[5] = .34 + B[i] * .46;
    });
    for (let k = 0; k < 4; k++) {
      const x = k * 256 + 6;
      S.c.fillStyle = 'rgba(14,14,17,.72)'; S.c.fillRect(x, 0, 5, n); S.c.fillStyle = 'rgba(205,200,196,.15)'; S.c.fillRect(x + 5, 0, 4, n);
      S.b.fillStyle = 'rgba(20,20,20,.8)'; S.b.fillRect(x, 0, 5, n); S.b.fillStyle = 'rgba(230,230,230,.55)'; S.b.fillRect(x + 5, 0, 26, n);
      for (let q = 0; q < 26; q++) { S.c.fillStyle = 'rgba(16,16,19,.55)'; S.c.beginPath(); S.c.ellipse(x + 3, rr(0, n), rr(5, 12), rr(12, 44), 0, 0, TAU); S.c.fill(); } // вытопленный битум вдоль шва
      const y = (k * 256 + 130) % n;
      S.c.fillStyle = 'rgba(14,14,17,.6)'; S.c.fillRect(k * 256 + 12, y, 250, 4); S.b.fillStyle = 'rgba(30,30,30,.7)'; S.b.fillRect(k * 256 + 12, y, 250, 4);
    }
    for (let k = 0; k < 8; k++) {
      const w = rr(60, 170), h = rr(50, 130), x = rr(0, n - w), y = rr(0, n - h);
      S.c.fillStyle = `rgba(${R() < .5 ? '26,27,32' : '140,136,132'},.24)`; S.c.fillRect(x, y, w, h);
      S.c.strokeStyle = 'rgba(12,12,15,.5)'; S.c.lineWidth = 3; S.c.strokeRect(x, y, w, h); S.b.strokeStyle = 'rgba(215,215,215,.5)'; S.b.lineWidth = 5; S.b.strokeRect(x, y, w, h);
    }
    for (let k = 0; k < 24; k++) S.crack(R, rr(0, n), rr(0, n), 8 + R() * 14 | 0, rr(.9, 2), 'rgba(12,12,15,.62)');
    std('roofA', 8, S, { bumpScale: 1.7, wx: { wet: 1 } });
  }
  /* --- Бетонная плитка крыши --- */
  {
    const n = 1024, S = new TexSet(n), A = noiseField(n, 4, 6, 21), B = noiseField(n, 140, 2, 22), E = noiseField(n, 24, 3, 24);
    const cell = n / 8, tone = new Float32Array(64).map(() => rr(-15, 15)), lift = new Float32Array(64).map(() => rr(-.05, .05));
    S.px((i, x, y, p) => {
      const cx = x / cell | 0, cy = y / cell | 0, fx = x % cell, fy = y % cell, e = Math.min(fx, fy, cell - fx, cell - fy), seam = e < 2.5 ? 1 : 0, edge = sstep(12, 2, e);
      let g = 146 + tone[cy * 8 + cx] + (A[i] - .5) * 54 + (B[i] - .5) * 30 - edge * (16 + E[i] * 22); if (seam) g *= .36;
      p[0] = g * 1.0; p[1] = g * .985; p[2] = g * .955; p[3] = seam ? .95 : .78 + (B[i] - .5) * .2; p[4] = 0; p[5] = seam ? .08 : .6 + lift[cy * 8 + cx] + (B[i] - .5) * .24 - edge * .1;
    });
    for (let k = 0; k < 13; k++) S.crack(R, rr(0, n), rr(0, n), 6 + R() * 10 | 0, rr(.8, 1.7), 'rgba(40,38,38,.6)');
    for (let k = 0; k < 9; k++) { const x = (R() * 8 | 0) * cell + cell, y = (R() * 8 | 0) * cell + cell; for (const c of [S.c, S.b]) { c.fillStyle = 'rgba(30,30,32,.75)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - rr(10, 34), y); c.lineTo(x, y - rr(10, 34)); c.fill(); } } // сколы углов
    std('roofB', 8, S, { bumpScale: 1.7, wx: { wet: 1 } });
  }
  /* --- Чистый бетон: парапеты, карнизы, колонны --- */
  {
    const n = 512, S = new TexSet(n), A = noiseField(n, 4, 6, 31), B = noiseField(n, 90, 2, 32), V = noiseField(n, 32, 2, 33);
    S.px((i, x, y, p) => {
      const pit = B[i] > .82 ? 1 : 0, streak = sstep(.55, .8, V[x]) * (.4 + A[i]) * 24, g = 166 + (A[i] - .5) * 58 + (B[i] - .5) * 26 - streak - pit * 40;
      p[0] = g * 1.01; p[1] = g * .985; p[2] = g * .945; p[3] = .84 + (A[i] - .5) * .25; p[4] = 0; p[5] = .55 + (B[i] - .5) * .5 + (A[i] - .5) * .2 - pit * .4;
    });
    for (let y = 0; y < n; y += 256) S.rect(0, y, n, 3, 'rgba(50,48,48,.6)', null, null, .1);
    S.rect(0, 0, 3, n, 'rgba(50,48,48,.5)', null, null, .1);
    for (const [x, y] of [[64, 60], [448, 60], [64, 316], [448, 316]]) { S.dot(x, y, 7, 'rgba(58,56,56,.9)', .9, 0, .1); S.c.fillStyle = 'rgba(70,50,36,.2)'; S.c.fillRect(x - 3, y, 6, rr(40, 110)); }
    for (let k = 0; k < 6; k++) S.crack(R, rr(0, n), rr(0, n), 6 + R() * 8 | 0, 1.2, 'rgba(44,42,42,.55)');
    std('trim', 4, S, { bumpScale: 1, wx: { streak: .34 } });
  }
  /* --- Кирпич: общая функция рисования кладки --- */
  const bricks = (S, n, pxw, pxh, base, A, seed) => {
    const Q = mulberry(seed), cols = Math.round(n / pxw), rows = Math.round(n / pxh), bw = n / cols, bh = n / rows, t = new Float32Array(cols * rows).map(() => Q());
    S.px((i, x, y, p) => {
      const ry = y / bh | 0, sh = (ry & 1) * bw / 2, xx = (x + sh) % n, rx = xx / bw | 0, fx = xx - rx * bw, fy = y - ry * bh;
      const m = fx < 1.6 || fy < 1.6, k = t[ry * cols + rx], burnt = k > .93 ? .62 : 1, g = (.80 + k * .4 + (A[i] - .5) * .5) * burnt;
      if (m) { p[0] = 160 * (.7 + A[i] * .5); p[1] = 152 * (.7 + A[i] * .5); p[2] = 141 * (.7 + A[i] * .5); } else { p[0] = base[0] * g; p[1] = base[1] * g * (1 - k * .1); p[2] = base[2] * g; }
      p[3] = m ? .95 : .8 + (k - .5) * .16; p[4] = 0; p[5] = m ? .25 : .62 + k * .22;
    });
  };
  {
    const S = new TexSet(512), A = noiseField(512, 4, 6, 41); bricks(S, 512, 32, 11, [168, 92, 68], A, 5);
    std('brickP', 4, S, { bumpScale: 1.4, wx: { streak: .3 } });
  }
  /* --- Окно: стекло с отражением неба, шторы, жалюзи. Свет в окнах включает шейдер: у каждого своя яркость --- */
  const glass = (S, x, y, w, h) => {
    const g = S.c.createLinearGradient(x, y, x + w * .35, y + h), d = rr(.85, 1.3);
    g.addColorStop(0, `rgb(${112 * d | 0},${140 * d | 0},${166 * d | 0})`); g.addColorStop(.55, `rgb(${70 * d | 0},${94 * d | 0},${118 * d | 0})`); g.addColorStop(1, `rgb(${54 * d | 0},${72 * d | 0},${92 * d | 0})`);
    S.rect(x, y, w, h, g, rr(.05, .12), .84, .12);
    const q = R(); let e = 1;
    if (q < .32) { const f = rr(.18, .7); S.rect(x, y, w, h * f, `rgba(${210 + rr(-20, 20) | 0},200,184,.5)`, .3, .3, null); e = .7; }
    else if (q < .5) for (let k = 0; k < h * rr(.3, 1); k += 9) S.rect(x, y + k, w, 4, 'rgba(214,210,202,.42)', .3, .3, null); // жалюзи
    else if (q < .62) { S.c.fillStyle = 'rgba(30,34,42,.5)'; S.c.fillRect(x + w * rr(.1, .5), y + h * .5, w * .3, h * .5); } // силуэт мебели
    S.e.fillStyle = `rgba(255,255,255,${e * .85})`; S.e.fillRect(x + 2, y + 2, w - 4, h - 4);
  };
  /* --- Фасад A: кирпич с окнами. Плитка 12 × 10.2 м = 4 окна × 3 этажа --- */
  {
    const n = 1024, S = new TexSet(n, true), A = noiseField(n, 4, 6, 42); bricks(S, n, 21.3, 7.4, [164, 90, 68], A, 6);
    const W = n / 4, H = n / 3;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = c * W + 64, y = r * H + 74, w = 128, h = 190;
      S.rect(x - 13, y - 26, w + 26, 26, '#d2c5b0', .8, 0, .95); S.rect(x + w / 2 - 12, y - 32, 24, 32, '#dccfba', .8, 0, 1); S.rect(x - 16, y + h, w + 32, 18, '#d8ccb8', .8, 0, 1); S.rect(x - 16, y + h + 18, w + 32, 9, 'rgba(20,12,10,.45)', null, null, .2);
      S.c.fillStyle = 'rgba(46,30,24,.18)'; for (let k = 0; k < 7; k++) S.c.fillRect(x + rr(-14, w + 10), y + h + 27, rr(2, 6), rr(14, 60));
      S.rect(x - 7, y, w + 14, h, '#33302e', .6, .1, .3); glass(S, x, y + 6, w, h - 12);
      S.rect(x + w / 2 - 4, y, 8, h, '#e8e1d5', .5, 0, .55); S.rect(x, y + h * .42, w, 8, '#e8e1d5', .5, 0, .55); S.rect(x - 7, y, 7, h, '#e8e1d5', .5, 0, .55); S.rect(x + w, y, 7, h, '#e8e1d5', .5, 0, .55);
    }
    std('brick', { cw: 3, fh: 3.4, c: 4, f: 3 }, S, { bumpScale: 1.6, emissiveIntensity: 1.25, wx: { streak: .22, win: [4, 3, .24] } });
  }
  /* --- Фасад B: бетонные панели, ленточные окна --- */
  {
    const n = 1024, S = new TexSet(n, true), A = noiseField(n, 4, 7, 51), B = noiseField(n, 128, 2, 52);
    S.px((i, x, y, p) => { const g = 188 + (A[i] - .5) * 56 + (B[i] - .5) * 24; p[0] = g * 1.01; p[1] = g * .975; p[2] = g * .92; p[3] = .8; p[4] = 0; p[5] = .6 + (B[i] - .5) * .3; });
    const W = n / 4, H = n / 3;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const X = c * W, Y = r * H;
      S.rect(X, Y, 5, H, '#625e58', .9, 0, .05); S.rect(X, Y, W, 5, '#625e58', .9, 0, .05); S.rect(X + 5, Y + 5, W - 10, 3, 'rgba(255,250,240,.35)', null, null, .8);
      for (const [a, b] of [[14, 16], [W - 12, 16], [14, H - 12], [W - 12, H - 12]]) S.dot(X + a, Y + b, 4, '#8d8880', .6, .3, .9);
      const x = X + 30, y = Y + 82, w = W - 60, h = 150;
      S.rect(x - 9, y - 9, w + 18, h + 18, '#454a52', .4, .6, .35);
      for (let k = 0; k < 3; k++) glass(S, x + k * (w / 3) + 2, y + 2, w / 3 - 5, h - 4);
      S.rect(x - 14, y + h + 9, w + 28, 12, '#dcd4c4', .8, 0, 1); S.c.fillStyle = 'rgba(66,56,48,.17)'; for (let k = 0; k < 10; k++) S.c.fillRect(x + rr(0, w), y + h + 21, rr(2, 7), rr(20, 76));
    }
    std('panel', { cw: 3.2, fh: 3.5, c: 4, f: 3 }, S, { bumpScale: 1.4, emissiveIntensity: 1.2, wx: { streak: .24, win: [4, 3, .22] } });
  }
  /* --- Фасад D: жилой дом со штукатуркой, лоджиями и перилами --- */
  {
    const n = 1024, S = new TexSet(n, true), A = noiseField(n, 5, 6, 55), B = noiseField(n, 128, 2, 56);
    S.px((i, x, y, p) => { const g = 206 + (A[i] - .5) * 40 + (B[i] - .5) * 18; p[0] = g; p[1] = g * .93; p[2] = g * .82; p[3] = .88; p[4] = 0; p[5] = .6 + (B[i] - .5) * .24; });
    const W = n / 4, H = n / 3;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const X = c * W, Y = r * H; S.rect(X, Y, W, 9, '#b7a68c', .85, 0, .9); S.rect(X, Y + 9, W, 6, 'rgba(40,30,22,.35)', null, null, .2);
      if (c % 2) { // лоджия: тёмная ниша, дверь, перила
        S.rect(X + 22, Y + 46, W - 44, H - 70, '#3a3835', .8, 0, .05); glass(S, X + 40, Y + 66, 74, H - 96); glass(S, X + 124, Y + 66, 88, 118);
        S.rect(X + 14, Y + H - 34, W - 28, 16, '#cdbfa8', .8, 0, 1); for (let k = 0; k < 14; k++) S.rect(X + 24 + k * ((W - 52) / 13), Y + H - 118, 4, 86, '#2d3138', .5, .6, .85); S.rect(X + 18, Y + H - 124, W - 36, 8, '#2d3138', .45, .6, 1);
        if (R() < .6) { S.c.fillStyle = ['#c65a3a', '#4f7f8d', '#d9b24a'][R() * 3 | 0]; S.c.fillRect(X + rr(40, 120), Y + H - 110, 56, 44); }
      } else { glass(S, X + 62, Y + 84, 132, 160); S.rect(X + 124, Y + 84, 7, 160, '#efe8db', .5, 0, .6); S.rect(X + 52, Y + 246, 152, 13, '#d8ccb6', .8, 0, 1); S.rect(X + 54, Y + 74, 148, 10, '#e6dcc8', .8, 0, .9); }
    }
    std('resid', { cw: 3.4, fh: 3.3, c: 4, f: 3 }, S, { bumpScale: 1.5, emissiveIntensity: 1.2, wx: { streak: .2, win: [4, 3, .3] } });
  }
  /* --- Фасад C: стеклянный занавес. Каждая панель чуть наклонена — отражения «ломаются» --- */
  const curtain = (name, seed, base, cols, rows, mull, spandrel, o) => {
    const n = 1024, S = new TexSet(n, true), N = cv(n, n), nc = N.getContext('2d'), Q = mulberry(seed), W = n / cols, H = n / rows;
    S.px((i, x, y, p) => { p[0] = mull[0]; p[1] = mull[1]; p[2] = mull[2]; p[3] = .38; p[4] = .75; p[5] = .8; });
    nc.fillStyle = 'rgb(128,128,255)'; nc.fillRect(0, 0, n, n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * W + 5, y = r * H + 5, w = W - 10, h = H - 10, k = .8 + Q() * .4, sp = spandrel && r % 2 === 1;
      if (sp) { S.rect(x, y, w, h, `rgb(${base[0] * .55 * k | 0},${base[1] * .55 * k | 0},${base[2] * .6 * k | 0})`, .28, .6, .7); }
      else {
        const g = S.c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, `rgb(${Math.min(255, base[0] * k * 1.1) | 0},${Math.min(255, base[1] * k * 1.1) | 0},${Math.min(255, base[2] * k * 1.1) | 0})`); g.addColorStop(1, `rgb(${base[0] * k * .88 | 0},${base[1] * k * .88 | 0},${base[2] * k * .88 | 0})`);
        S.rect(x, y, w, h, g, .035 + Q() * .06, .94, .4);
        if (Q() < .16) S.rect(x, y, w, h * (.2 + Q() * .5), 'rgba(214,208,196,.3)', .28, .5, null);
        S.e.fillStyle = 'rgba(255,255,255,.7)'; S.e.fillRect(x + 3, y + 3, w - 6, h - 6);
      }
      S.c.fillStyle = 'rgba(255,255,255,.14)'; S.c.fillRect(x, y, w, 2); S.c.fillRect(x, y, 2, h); // фаска стекла
      nc.fillStyle = `rgb(${128 + (Q() - .5) * 9 | 0},${128 + (Q() - .5) * 9 | 0},255)`; nc.fillRect(x, y, w, h);
    }
    std(name, { cw: o.cw, fh: o.fh, c: cols, f: rows }, S, { normalMap: toTex(N), emissiveIntensity: .9, envMapIntensity: 1.2, wx: { win: [cols, rows, .1] } });
  };
  curtain('glass', 61, [132, 166, 190], 8, 6, [64, 70, 78], false, { cw: 1.5, fh: 1.75 });
  curtain('tower', 62, [164, 154, 142], 8, 8, [196, 186, 170], true, { cw: 1.6, fh: 1.75 });

  /* --- Оцинковка вентиляции: фальцы, заклёпки, подтёки ржавчины --- */
  {
    const n = 512, S = new TexSet(n), A = noiseField(n, 6, 5, 71), B = noiseField(n, 40, 3, 72), F = noiseField(n, 20, 2, 73);
    S.px((i, x, y, p) => { const sp = F[i] > .6 ? 8 : F[i] < .4 ? -8 : 0, g = 176 + (A[i] - .5) * 50 + (B[(y >> 1) * n + ((x * 7) % n)] - .5) * 18 + sp; p[0] = g; p[1] = g * 1.005; p[2] = g * 1.02; p[3] = .32 + (A[i] - .5) * .5; p[4] = .9; p[5] = .5; });
    for (let k = 0; k < 2; k++) { S.rect(0, k * 256, n, 9, '#9a9da0', .4, .9, 1); S.rect(0, k * 256 + 9, n, 4, '#4c4e54', .7, .6, .1); for (let x = 16; x < n; x += 42) S.dot(x + 3, k * 256 + 24, 4.4, '#878b90', .42, .85, 1); }
    S.c.fillStyle = 'rgba(126,70,38,.2)'; for (let k = 0; k < 18; k++) { const x = (R() * 12 | 0) * 42 + 17; S.c.fillRect(x, rr(20, 60) + (k & 1) * 256, rr(2, 6), rr(20, 110)); }
    S.c.strokeStyle = 'rgba(240,244,248,.16)'; S.c.lineWidth = 1; for (let k = 0; k < 40; k++) { const x = rr(0, n), y = rr(0, n); S.c.beginPath(); S.c.moveTo(x, y); S.c.lineTo(x + rr(-60, 60), y + rr(-9, 9)); S.c.stroke(); } // царапины
    std('metal', 2, S, { bumpScale: .9, wx: { wear: 1, rust: .55 } });
  }
  /* --- Крашеный профлист --- */
  {
    const n = 512, S = new TexSet(n), A = noiseField(n, 6, 6, 81);
    S.px((i, x, y, p) => { const f = (x % 64) / 64, r = f < .5 ? 1 : 0, e = (f < .06 || (f > .5 && f < .56)) ? 1 : 0, w = sstep(.6, .75, A[i]); const g = 210 + (A[i] - .5) * 44 - e * 50; p[0] = lerp(g, 128, w * .7); p[1] = lerp(g, 84, w * .7); p[2] = lerp(g, 60, w * .7); p[3] = .5 + w * .35; p[4] = .25 * (1 - w); p[5] = r ? .85 : .3; });
    std('paint', 2, S, { bumpScale: 1.2, wx: { wear: 1, rust: .5 } });
  }
  /* --- Доски --- */
  {
    const n = 512, S = new TexSet(n), A = noiseField(n, 4, 6, 91), t = new Float32Array(8).map(() => rr(.75, 1.2));
    S.px((i, x, y, p) => { const c = x >> 6, f = x & 63, gr = A[((y >> 4) * n + (x * 3) % n) % (n * n)], g = t[c] * (.8 + gr * .5); p[0] = 150 * g; p[1] = 108 * g; p[2] = 74 * g; p[3] = .82; p[4] = 0; p[5] = f < 4 ? .1 : .6 + gr * .3; if (f < 4) { p[0] *= .3; p[1] *= .3; p[2] *= .3; } });
    for (let c = 0; c < 8; c++) for (const y of [30, 286]) for (const q of [16, 48]) S.dot(c * 64 + q, y, 3, '#4b4038', .5, .6, .2);
    std('wood', 2, S, { bumpScale: 1.1, wx: { wear: 1 } });
  }
  /* --- Солнечные панели: ячейки, токосъёмные дорожки, алюминиевая рамка --- */
  {
    const n = 256, S = new TexSet(n); S.px((i, x, y, p) => { const e = Math.min(x, y, n - 1 - x, n - 1 - y); if (e < 7) { p[0] = p[1] = p[2] = 196; p[3] = .35; p[4] = .9; p[5] = 1; return; } const cx = (x - 7) % 40.3, cy = (y - 7) % 40.3, g = cx < 1.4 || cy < 1.4, b = Math.abs(cx - 13) < .8 || Math.abs(cx - 27) < .8; p[0] = g ? 150 : b ? 90 : 16; p[1] = g ? 158 : b ? 100 : 26; p[2] = g ? 170 : b ? 118 : 60; p[3] = .1; p[4] = .7; p[5] = .5; });
    std('solar', 1.6, S, { bumpScale: .5 });
  }
  /* --- Озеленённая крыша --- */
  {
    const n = 512, S = new TexSet(n), A = noiseField(n, 6, 6, 95), B = noiseField(n, 90, 2, 96), C = noiseField(n, 12, 3, 97);
    S.px((i, x, y, p) => { const g = .62 + (A[i] - .5) * .9 + (B[i] - .5) * .9, k = sstep(.55, .7, C[i]); p[0] = lerp(74, 126, k) * g; p[1] = lerp(112, 128, k) * g; p[2] = lerp(48, 56, k) * g; p[3] = .95; p[4] = 0; p[5] = B[i]; });
    std('grass', 4, S, { bumpScale: 2.2 });
  }
  /* --- Простые материалы: сталь, краска, резина, пластик. Износ добавляет мировой шум --- */
  std('steel', 1, null, { color: 0x959aa2, roughness: .36, metalness: .85, wx: { wear: 1, rust: .5 } });
  std('flat', 1, null, { color: 0xffffff, roughness: .62, metalness: .05, wx: { wear: 1 } });
  std('plastic', 1, null, { color: 0xffffff, roughness: .34, metalness: 0 });
  std('rubber', 1, null, { color: 0x1c1d21, roughness: .92, metalness: 0 });
  std('hot', 1, null, { color: 0xff4a1c, roughness: .42, metalness: .05, emissive: 0xff3a10, emissiveIntensity: .22, wx: { wear: 1 } });
  std('leaf', 1, null, { color: 0x66963f, roughness: .8, metalness: 0 });
  std('lamp', 1, null, { color: 0xffffff, roughness: .4, emissive: 0xffc27a, emissiveIntensity: 2.4 });
  std('beacon', 1, null, { color: 0xff2a10, roughness: .4, emissive: 0xff2208, emissiveIntensity: 4 });
  std('neon', 1, null, { color: 0x20222a, roughness: .4, emissive: 0xffffff, emissiveIntensity: 3.6, wx: { neon: 1 } });
}
