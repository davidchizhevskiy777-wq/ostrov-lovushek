
/* ---------- 04. Небо, воздушная перспектива, вода, отражения (GLSL) ----------
   Слои камер: 0 — неподвижный мир, 1 — бегун и эффекты, 2 — вода и мелочь.
   Кубкарта видит только 0, плоское зеркало 0 и 1, основная камера всё. */
camera.layers.enable(1); camera.layers.enable(2);
const setLayer = (o, n) => { o.traverse(q => q.layers.set(n)); return o; };
const glv = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
/* Градиент рассеивания общий для неба, тумана и отражений в воде, поэтому горизонт сходится без шва */
const GL_SKY = /* glsl */`
#ifndef K_SKY
#define K_SKY
const vec3 K_SUN = ${glv(SUN)};
const vec3 K_SUNC = vec3(1.0,0.75,0.47);
vec3 skyGrad(vec3 d){
  float h = clamp(d.y,0.0,1.0), mu = max(dot(d,K_SUN),0.0);
  vec2 sh = normalize(K_SUN.xz), dh = normalize(d.xz + vec2(1e-5));
  float side = dot(sh,dh)*0.5+0.5, s2 = side*side;
  vec3 hor = mix(vec3(0.55,0.60,0.76), vec3(1.24,0.76,0.42), s2);
  vec3 mid = mix(vec3(0.23,0.43,0.78), vec3(0.62,0.62,0.68), s2);
  vec3 zen = vec3(0.042,0.150,0.445);
  vec3 c = mix(hor, mid, 1.0-exp(-h*8.5));
  c = mix(c, zen, smoothstep(0.06,0.86,h));
  c += vec3(0.20,0.09,0.10)*exp(-pow((h-0.075)*13.0,2.0))*(1.0-s2)*0.55;
  c += K_SUNC*vec3(1.0,0.70,0.40)*pow(mu,6.0)*0.30*(1.0-h*0.6);
  c += K_SUNC*pow(mu,40.0)*0.50;
  return c;
}
#endif
`;
/* Туман Three.js заменён на рассеивание по направлению взгляда и густую дымку у воды */
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: `#ifdef USE_FOG
    varying vec3 vFogDir;
  #endif`,
  fog_vertex: `#ifdef USE_FOG
    vFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
  #endif`,
  fog_pars_fragment: `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vFogDir;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
    ${GL_SKY}
  #endif`,
  fog_fragment: `#ifdef USE_FOG
    float kL = length( vFogDir ); vec3 kD = vFogDir / max( kL, 0.001 );
    #ifdef FOG_EXP2
      float kH = cameraPosition.y + vFogDir.y;
      float kd = fogDensity * mix( 1.7, 1.0, smoothstep( 0.0, 42.0, kH ) );
      float kF = 1.0 - exp( - kd * kd * kL * kL );
    #else
      float kF = smoothstep( fogNear, fogFar, kL );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, skyGrad( normalize( vec3( kD.x, max( kD.y, 0.0 ) * 0.6 + 0.012, kD.z ) ) ) * 0.94, kF );
  #endif`
});
scene.fog = new THREE.FogExp2(0xe0a880, 0.0024);

const NRIP = 8;
const U = { time: WXU.time, env: { value: null }, norm: { value: null }, rip: { value: Array.from({ length: NRIP }, () => new THREE.Vector4(0, 0, 0, -99)) }, ripA: { value: new Float32Array(NRIP).fill(1) }, pl: { value: null }, plM: { value: new THREE.Matrix4() }, plY: { value: -999 }, plK: { value: 0 } };

/* Купол: три слоя облаков — перистые, кучевые с самозатенением и облачная гряда у горизонта */
function makeSky(sunPower) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: U.time, uSun: { value: sunPower }, uNT: NT.u },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform float uTime, uSun; uniform sampler2D uNT;
      ${GL_SKY}
      float deck(vec2 q, vec2 w){ vec4 a = texture2D(uNT,q*0.074+w), b = texture2D(uNT,q*0.27+w*2.3+a.r*0.06), c = texture2D(uNT,q*0.93-w*3.1); return a.r*0.58+b.a*0.20+b.r*0.16+c.g*0.12; }
      void main(){
        vec3 d = normalize(vD); float mu = dot(d,K_SUN), mp = max(mu,0.0);
        vec3 c = skyGrad(d); float block = 0.0;
        if(d.y > 0.0){
          vec2 q = d.xz/(d.y+0.15), sd = normalize(K_SUN.xz);
          float t = uTime*0.0011, sil = pow(mp,9.0);
          float ci = texture2D(uNT,q*vec2(0.030,0.115)+vec2(t*0.9,0.3)).r*0.6+texture2D(uNT,q*vec2(0.11,0.46)+vec2(t*1.7,0.7)).r*0.4;
          ci = smoothstep(0.52,0.92,ci)*smoothstep(0.08,0.38,d.y);
          c = mix(c,c*0.75+vec3(0.44,0.40,0.42)+K_SUNC*sil*0.5,ci*0.50);
          float n = deck(q,vec2(t,t*0.4)), cov = smoothstep(0.575,0.80,n)*smoothstep(0.02,0.17,d.y);
          float n2 = deck(q+sd*0.42,vec2(t,t*0.4)), lit = clamp(0.60+(n-n2)*4.2-(n-0.66)*1.2,0.0,1.25);
          vec3 shade = mix(vec3(0.36,0.41,0.55),vec3(0.62,0.50,0.50),pow(mp,2.0)), light = mix(vec3(1.02,0.90,0.80),vec3(1.40,1.02,0.70),pow(mp,2.0));
          vec3 cc = mix(shade,light,lit)+K_SUNC*sil*(1.0-cov*0.55)*1.25;
          c = mix(c,cc,cov*0.86); block = cov*0.55;
          float az = atan(d.x,-d.z), bn = texture2D(uNT,vec2(az*0.34+t*0.25,0.21)).r*0.62+texture2D(uNT,vec2(az*1.18+t*0.4,0.64)).a*0.22+texture2D(uNT,vec2(az*3.1,d.y*2.2)).g*0.16;
          float top = 0.030+bn*0.115, bank = smoothstep(top+0.010,top-0.012,d.y)*smoothstep(0.30,0.52,bn), rim = smoothstep(top-0.030,top,d.y);
          c = mix(c,mix(mix(vec3(0.46,0.49,0.63),vec3(0.98,0.68,0.47),pow(mp,1.5)),mix(vec3(0.92,0.80,0.76),vec3(1.55,1.02,0.62),pow(mp,2.0)),rim),bank*0.62*smoothstep(0.0,0.03,d.y));
        } else c = mix(c,vec3(0.10,0.12,0.14),smoothstep(0.0,-0.25,d.y));
        float disc = smoothstep(0.99925,0.99962,mu);
        c += K_SUNC*vec3(1.15,1.05,0.95)*(1.0-block)*(disc*uSun + pow(mp,1100.0)*min(uSun,3.4) + pow(mp,190.0)*min(uSun*0.1,0.42));
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  /* небо рисуется после непрозрачного мира: закрытые домами пиксели шейдер не считает */
  const s = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 24), m); s.frustumCulled = false; s.renderOrder = 900; return s;
}

/* Бесшовная карта нормалей ряби: с мип-уровнями, поэтому вдали вода не «шумит» */
function buildWaterNormals() {
  const n = 256, h = noiseField(n, 6, 5, 301, .55), h2 = noiseField(n, 11, 4, 302, .5), d = new Uint8Array(n * n * 4);
  const H = (x, y) => { const i = ((y + n) % n) * n + (x + n) % n; return h[i] * .65 + Math.abs(h2[i] - .5) * -.7; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * 9, dy = (H(x, y - 1) - H(x, y + 1)) * 9, l = 1 / Math.hypot(dx, dy, 1), k = (y * n + x) * 4;
    d[k] = (dx * l * .5 + .5) * 255; d[k + 1] = (dy * l * .5 + .5) * 255; d[k + 2] = (l * .5 + .5) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = MAXANI; t.needsUpdate = true;
  U.norm.value = t;
}

/* Залив: рябь четырёх масштабов, порывы ветра, Френель, солнечная дорожка с искрами */
function makeCanal() {
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform float uTime; uniform samplerCube tEnv; uniform sampler2D tNorm, uNT;
      #include <common>
      #include <fog_pars_fragment>
      ${GL_SKY}
      vec2 N2(vec2 u){ return texture2D(tNorm,u).xy*2.0-1.0; }
      void main(){
        vec3 V = cameraPosition-vW; float D = length(V); V /= D;
        vec2 p = vW.xz; float t = uTime, far = smoothstep(30.0,380.0,D);
        float gust = 0.62+0.76*texture2D(uNT,p*0.0021+vec2(t*0.0016,t*0.0009)).r;
        vec2 g = N2(p*0.0135+vec2(t*0.0052,t*0.0031))*1.15 + N2(p.yx*0.041-vec2(t*0.0105,-t*0.0074))*0.85 + N2(p*0.136+vec2(-t*0.021,t*0.017))*0.55*gust + N2(p*0.47+vec2(t*0.05,-t*0.041))*0.26*gust*(1.0-far);
        vec3 N = normalize(vec3(g.x*mix(0.17,0.10,far),1.0,g.y*mix(0.17,0.10,far)));
        float nv = max(dot(N,V),0.015), F = 0.03+0.97*pow(1.0-nv,5.0);
        vec3 R = reflect(-V,N); R.y = abs(R.y)+0.012; R = normalize(R);
        vec3 refl = mix(skyGrad(R), textureCube(tEnv,R).rgb, 0.66);
        float crest = clamp(g.x*0.5+g.y*0.4+0.35,0.0,1.0);
        vec3 deep = mix(vec3(0.008,0.042,0.060),vec3(0.026,0.125,0.140),crest*0.62*gust);
        vec3 col = mix(deep,refl,F);
        float s = max(dot(R,K_SUN),0.0);
        float glint = pow(s,mix(760.0,190.0,far))*mix(46.0,15.0,far) + pow(s,46.0)*0.80 + pow(s,9.0)*0.05;
        col += K_SUNC*glint*(0.28+0.72*F);
        gl_FragColor = vec4(min(col,vec3(30.0)),1.0);
        #include <fog_fragment>
      }`
  });
  Object.assign(m.uniforms, { uTime: U.time, tEnv: U.env, tNorm: U.norm, uNT: NT.u });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-PI / 2), m); mesh.frustumCulled = false; mesh.layers.set(2); return mesh;
}

/* Лужи. Форму задаёт одна формула над общей шумовой текстурой: её считают и шейдер (pudM), и процессор
   (puddleDepth), поэтому брызги, звук и круги появляются ровно там, где видна вода */
const PUD = [], pudS = k => k * .1371 + .05;
const GL_PUD = /* glsl */`
  float pudM(vec2 w, vec2 L, float S){ float s = 1.0-dot(L,L); return s*1.18-texture2D(uNT,w*0.0194+S).b*0.62-texture2D(uNT,w*0.0594-S).b*0.26-texture2D(uNT,w*0.1875+S*1.7).b*0.07; }`;
function puddleDepth(q, x, z) { // > 0 — вода, около нуля — мокрая кромка
  const u = (x - q.x) / q.a, v = (z - q.z) / q.b, s = 1 - u * u - v * v; if (s <= 0) return -1; const S = pudS(q.k);
  return s * 1.18 - ntex(2, x * .0194 + S, z * .0194 + S) * .62 - ntex(2, x * .0594 - S, z * .0594 - S) * .26 - ntex(2, x * .1875 + S * 1.7, z * .1875 + S * 1.7) * .07;
}
function puddleAt(x, y, z, r = .06) {
  for (const q of PUD) { if (Math.abs(y - q.y) > .3 || Math.abs(x - q.x) > q.a || Math.abs(z - q.z) > q.b) continue; if (puddleDepth(q, x, z) > .015 || r && (puddleDepth(q, x + r, z) > .03 || puddleDepth(q, x - r, z) > .03)) return q; }
  return null;
}
function makePuddles() {
  const P = [], L = [], S = [], I = [];
  PUD.forEach((q, k) => {
    q.k = k; const b = P.length / 3;
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { P.push(q.x + u * q.a, q.y, q.z + v * q.b); L.push(u, v); S.push(pudS(k)); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    fog: true, lights: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]),
    vertexShader: `
      attribute vec2 aL; attribute float aS; varying vec2 vL; varying float vS; varying vec3 vW; varying vec4 vPl; uniform mat4 uPlM;
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      void main(){
        vL = aL; vS = aS;
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        #include <fog_vertex>
        vW = (modelMatrix*vec4(position,1.0)).xyz; vPl = uPlM*vec4(vW,1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vL; varying float vS; varying vec3 vW; varying vec4 vPl;
      uniform float uTime, uPlY, uPlK; uniform samplerCube tEnv; uniform sampler2D tNorm, uNT, tPl; uniform vec4 uRip[${NRIP}]; uniform float uRipA[${NRIP}];
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      ${GL_SKY}${GL_PUD}
      vec2 N2(vec2 u){ return texture2D(tNorm,u).xy*2.0-1.0; }
      void main(){
        float s = 1.0-dot(vL,vL); if(s <= 0.0) discard;
        float m = pudM(vW.xz,vL,vS), water = smoothstep(0.0,0.035,m), wet = smoothstep(-0.20,0.0,m)*smoothstep(0.0,0.16,s);
        if(wet < 0.01) discard;
        vec3 V = normalize(cameraPosition-vW);
        float gust = 0.35+1.1*texture2D(uNT,vW.xz*0.021+uTime*vec2(0.012,0.007)).r;
        vec2 g = (N2(vW.xz*0.23+uTime*vec2(0.021,0.013))+N2(vW.zx*0.51-uTime*vec2(0.017,0.024))*0.7)*0.024*smoothstep(0.0,0.25,m)
               + N2(vW.xz*1.35+uTime*vec2(0.09,-0.07))*0.011*gust*smoothstep(0.02,0.2,m);
        float crest = 0.0;
        for(int i=0;i<${NRIP};i++){
          vec2 d = vW.xz-uRip[i].xy; float r = length(d)+1e-3, a = uTime-uRip[i].w, k = uRipA[i];
          if(a > 0.0 && a < 1.9 && abs(uRip[i].z-vW.y) < 0.6){ float x = r-a*(2.3+0.5*k), w = exp(-abs(x)*(3.6-0.7*k))*exp(-a*2.1); float q = sin(x*17.0)*w*k; g += d/r*q*0.30; crest += max(q,0.0)*k; }
        }
        vec3 N = normalize(vec3(g.x,1.0,g.y));
        float nv = max(dot(N,V),0.02), F = 0.045+0.955*pow(1.0-nv,3.9);
        vec3 R = reflect(-V,N); R.y = abs(R.y)+0.004; R = normalize(R);
        vec3 refl = textureCube(tEnv,R).rgb;
        if(uPlK > 0.0 && abs(vW.y-uPlY) < 0.12){ vec2 uv = vPl.xy/vPl.w+g*vec2(0.55,0.85); vec2 e = smoothstep(vec2(0.0),vec2(0.04),uv)*smoothstep(vec2(1.0),vec2(0.96),uv); refl = mix(refl,texture2D(tPl,clamp(uv,0.002,0.998)).rgb,uPlK*e.x*e.y); }
        float sh = getShadowMask(), sp = max(dot(R,K_SUN),0.0);
        vec3 spec = min(refl,vec3(9.0))*F + K_SUNC*sh*(pow(sp,1500.0)*44.0+pow(sp,120.0)*1.3)*(0.3+0.7*F) + K_SUNC*crest*0.05*sh;
        /* вода прозрачна сверху и зеркальна под острым углом; сквозь неё видно потемневшую крышу */
        float T = mix(0.60,0.34,smoothstep(0.0,0.30,m)), aW = 1.0-(1.0-F)*T;
        float rimL = smoothstep(-0.20,-0.02,m)*(1.0-water);
        vec3 wetC = refl*pow(1.0-nv,4.0)*0.30*rimL; float aR = wet*0.50;
        float a = mix(aR,aW,water); vec3 col = mix(wetC,spec,water);
        gl_FragColor = vec4(col/max(a,0.02),a);
        #include <fog_fragment>
      }`
  });
  Object.assign(m.uniforms, { uTime: U.time, tEnv: U.env, tNorm: U.norm, uRip: U.rip, uRipA: U.ripA, uNT: NT.u, tPl: U.pl, uPlM: U.plM, uPlY: U.plY, uPlK: U.plK });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.layers.set(2); return mesh;
}
let ripI = 0;
function ripple(x, y, z, k = 1) { ripI = (ripI + 1) % NRIP; U.rip.value[ripI].set(x, z, y + .07, U.time.value); U.ripA.value[ripI] = k; }

/* Карта окружения: небо, солнце, вода и силуэты города → PMREM */
function buildEnvironment() {
  const s = new THREE.Scene(), sky = makeSky(10); s.add(sky);
  const R = mulberry(12), trash = [];
  for (let i = 0; i < 100; i++) {
    const a = R() * TAU, r = 90 + R() * 160, h = 8 + Math.pow(R(), 2) * 62, d = V3(Math.sin(a), 0, -Math.cos(a)), mu = Math.max(0, d.dot(SUN)), k = .18 + R() * .2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(14 + R() * 18, h, 14 + R() * 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(k * (1 + mu), k * (.94 + mu * .5), k * (1.04 + mu * .1)) }));
    b.position.set(d.x * r, h / 2 - 26, d.z * r); s.add(b); trash.push(b);
  }
  const fl = new THREE.Mesh(new THREE.CircleGeometry(420, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.19, .19, .20) })); fl.position.y = -26; s.add(fl); trash.push(fl, sky);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.012, 0.5, 900);
  scene.environment = rt.texture; pm.dispose(); for (const o of trash) { o.geometry.dispose(); o.material.dispose(); }
}

/* Живая кубкарта вокруг бегуна: по грани за кадр, двойной буфер. Её отражают лужи и залив */
const Probe = {
  size: 256, dist: 26,
  mk() { const c = new THREE.CubeCamera(0.5, 520, new THREE.WebGLCubeRenderTarget(this.size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); c.coordinateSystem = renderer.coordinateSystem; c.updateCoordinateSystem(); return c; },
  init() { this.a = this.mk(); this.b = this.mk(); this.face = -1; this.at = V3(1e9, 0, 0); U.env.value = this.a.renderTarget.texture; },
  setSize(n) { if (n === this.size || !this.a) { this.size = n; return; } this.size = n; const p = this.at.clone(); this.a.renderTarget.dispose(); this.b.renderTarget.dispose(); this.init(); this.full(p); },
  start(p) { this.b.position.set(p.x, p.y + 2.6, p.z); this.b.updateMatrixWorld(true); this.at.copy(p); this.face = 0; },
  step() {
    const f = this.face, rt = this.b.renderTarget, au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; rt.texture.generateMipmaps = f === 5;
    renderer.setRenderTarget(rt, f); renderer.render(scene, this.b.children[f]); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = au;
    if (f === 5) { const t = this.a; this.a = this.b; this.b = t; U.env.value = this.a.renderTarget.texture; this.face = -1; } else this.face++;
  },
  full(p) { this.start(p); while (this.face >= 0) this.step(); },
  tick(p) { if (this.face >= 0) this.step(); else if (this.at.distanceToSquared(p) > this.dist * this.dist) this.start(p); }
};

/* Плоское отражение ближайшей активной крыши: уменьшенный кадр зеркальной камеры, в нём виден и бегун */
const Mirror = {
  on: false, rt: null, cam: new THREE.PerspectiveCamera(), k: 0, tick: 0,
  size(w, h, scale) { if (this.rt) this.rt.dispose(); this.rt = null; this.on = scale > 0; U.plK.value = 0; if (!this.on) return; this.rt = new THREE.WebGLRenderTarget(Math.max(2, w * scale | 0), Math.max(2, h * scale | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.pl.value = this.rt.texture; },
  pick(px, py, pz) { // ближайшая лужа перед камерой
    let best = null, bd = 30; camera.getWorldDirection(_v); const cy = camera.position.y;
    for (const q of PUD) { if (q.y > cy - .2 || q.y < py - 4.5 || q.y > py + 1.2) continue; const dx = q.x - camera.position.x, dz = q.z - camera.position.z, r = Math.max(q.a, q.b), d = Math.hypot(dx, dz) - r; if (d > bd || dx * _v.x + dz * _v.z < -r) continue; bd = d; best = q; }
    return best;
  },
  render(px, py, pz) {
    if (!this.on) return; const q = this.pick(px, py, pz); if (!q) { U.plK.value = 0; return; }
    const Y = q.y, c = this.cam, e = camera.matrixWorld.elements; U.plY.value = Y; U.plK.value = .94;
    c.position.set(camera.position.x, 2 * Y - camera.position.y, camera.position.z); _v.set(-e[8], -e[9], -e[10]); _w.set(e[4], -e[5], e[6]); c.up.copy(_w); _v.y = -_v.y; _v.add(c.position); c.lookAt(_v); c.near = camera.near; c.far = 380; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    U.plM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    /* косая ближняя плоскость отсекает всё ниже воды */
    _pl.set(_w.set(0, 1, 0), -(Y + .02)).applyMatrix4(c.matrixWorldInverse); const P4 = c.projectionMatrix.elements, x = (Math.sign(_pl.normal.x) + P4[8]) / P4[0], y = (Math.sign(_pl.normal.y) + P4[9]) / P4[5], w = (1 + P4[10]) / P4[14], k = 2 / (_pl.normal.x * x + _pl.normal.y * y - _pl.normal.z + _pl.constant * w);
    P4[2] = _pl.normal.x * k; P4[6] = _pl.normal.y * k; P4[10] = _pl.normal.z * k + 1; P4[14] = _pl.constant * k;
    c.layers.set(0); c.layers.enable(1); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = au;
  }
};
const _pl = new THREE.Plane();
