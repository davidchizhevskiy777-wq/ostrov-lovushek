
/* ---------- 18. Постобработка и качество ----------
   HDR-кадр → контактное затенение → свечение и лучи → размытие движения по глубине (без бегуна)
   → блики объектива с проверкой перекрытия → адаптация экспозиции → ACES */
const Q = { shadow: 2048, probe: 256, mirror: .5, ao: true, rays: true, bloom: true, blur: .6, far: 1 };
const Post = {
  ok: false, lvl: 1, levels: [], w: 0, h: 0, ex: 0, fpsV: 60,
  init() {
    this.ok = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    const d = devicePixelRatio || 1, c = v => Math.min(d, v), hi = TOUCH ? 2 : 2, mid = TOUCH ? 1.5 : 1.5;
    /* сначала отключаются эффекты, потом падает разрешение */
    this.levels = [
      { pr: c(hi), ms: 4, sm: TOUCH ? 2048 : 4096, probe: 256, mir: .6, ao: 1, rays: 1, blur: 1, n: 'максимум' },
      { pr: c(mid), ms: 4, sm: 2048, probe: 256, mir: .5, ao: 1, rays: 1, blur: 1, n: 'высокое' },
      { pr: c(mid), ms: 4, sm: 2048, probe: 256, mir: .35, ao: 0, rays: 1, blur: 1, n: 'хорошее' },
      { pr: c(mid), ms: 2, sm: 2048, probe: 128, mir: 0, ao: 0, rays: 1, blur: 1, n: 'среднее' },
      { pr: c(1.25), ms: 0, sm: 1024, probe: 128, mir: 0, ao: 0, rays: 0, blur: 0, n: 'облегчённое' },
      { pr: c(1), ms: 0, sm: 1024, probe: 128, mir: 0, ao: 0, rays: 0, blur: 0, n: 'быстрое' },
      { pr: .78, ms: 0, sm: 1024, probe: 64, mir: 0, ao: 0, rays: 0, blur: 0, n: 'минимум' }
    ];
    if (!this.ok) return;
    const V = 'varying vec2 vU; void main(){ vU=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }', T = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }), mk = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 vU;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.q = new THREE.Mesh(g, null); this.q.frustumCulled = false; this.sc.add(this.q);
    this.mDown = mk('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,vU+o*px).rgb; if(first>0.5){ c=min(c,vec3(24.0)); float l=max(c.r,max(c.g,c.b)); c*=max(l-1.0,0.0)/max(l,0.001); c/=1.0+l*0.06; } return c; } void main(){ vec3 c=s(vec2(0))*0.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*0.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*0.0625; gl_FragColor=vec4(c,1.0); }', { t: T(), px: v2(), first: { value: 0 } });
    this.mUp = mk('uniform sampler2D t; uniform vec2 px; uniform float k; vec3 s(vec2 o){ return texture2D(t,vU+o*px).rgb; } void main(){ vec3 c=s(vec2(0))*4.0+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.0+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)); gl_FragColor=vec4(c/16.0*k,1.0); }', { t: T(), px: v2(), k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mRay = mk('uniform sampler2D t; uniform vec2 sun; uniform float k; void main(){ vec2 d=(sun-vU)*0.92/26.0, p=vU; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5); p+=d*j; vec3 c=vec3(0.0); float w=1.0; for(int i=0;i<26;i++){ p+=d; c+=min(texture2D(t,p).rgb,vec3(5.0))*w; w*=0.945; } gl_FragColor=vec4(c/26.0*k,1.0); }', { t: T(), sun: v2(), k: { value: 0 } });
    const DEP = 'uniform sampler2D tD; uniform vec2 uNF, uTan; float Z(vec2 u){ float d=texture2D(tD,u).x; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }\n';
    this.mAO = mk(DEP + `uniform vec2 px; vec3 VP(vec2 u){ float z=Z(u); return vec3((u*2.0-1.0)*uTan*z,-z); }
      void main(){ vec3 p=VP(vU); float z=-p.z; if(z>95.0){ gl_FragColor=vec4(1.0); return; }
        vec3 a=VP(vU+vec2(px.x,0.0))-p, b=p-VP(vU-vec2(px.x,0.0)), c=VP(vU+vec2(0.0,px.y))-p, d=p-VP(vU-vec2(0.0,px.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy));
        float r0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), s=0.0; vec2 R=vec2(0.62)/(uTan*z*2.0); R=min(R,vec2(0.16));
        for(int i=0;i<9;i++){ float f=(float(i)+0.5)/9.0, an=(float(i)*2.399963+r0*6.2831); vec2 u=vU+vec2(cos(an),sin(an))*R*sqrt(f); vec3 v=VP(u)-p; float l=dot(v,v); s+=max(dot(v,n)-0.012-0.0022*z,0.0)/(l+0.045)*smoothstep(1.3,0.35,sqrt(l)); }
        float ao=1.0-clamp(s*0.115,0.0,0.72); gl_FragColor=vec4(vec3(mix(ao,1.0,smoothstep(45.0,95.0,z))),1.0); }`, { tD: T(), uNF: v2(), uTan: v2(), px: v2() });
    this.mAB = mk(DEP + 'uniform sampler2D t; uniform vec2 px; void main(){ float z=Z(vU), s=0.0, w=0.0; for(int i=-1;i<3;i++) for(int j=-1;j<3;j++){ vec2 u=vU+(vec2(float(i),float(j))-0.5)*px; float k=exp(-abs(Z(u)-z)*(6.0/(1.0+z*0.12))); s+=texture2D(t,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/max(w,0.001)),1.0); }', { t: T(), tD: T(), uNF: v2(), uTan: v2(), px: v2() });
    this.mLum = mk('uniform sampler2D t,tP; uniform float r; void main(){ float s=0.0; for(int i=0;i<8;i++) for(int j=0;j<8;j++){ vec2 u=(vec2(float(i),float(j))+0.5)/8.0; float l=dot(min(texture2D(t,u).rgb,vec3(6.0)),vec3(0.2126,0.7152,0.0722)); s+=log(l+0.02); } float a=exp(s/64.0), b=texture2D(tP,vec2(0.5)).r; gl_FragColor=vec4(b>0.0&&b<50.0?mix(b,a,r):a,0.0,0.0,1.0); }', { t: T(), tP: T(), r: { value: 1 } });
    this.mOut = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: T(), b: T(), r: T(), ao: T(), tL: T(), tD: T(), uNF: v2(), uTan: v2(), uK: { value: new THREE.Vector4() }, uT: U.time, uPrev: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3() }, uAsp: { value: 1 }, uFl: { value: 1 }, uEx: { value: 1 }, uGr: { value: 1 } },
      vertexShader: 'varying vec2 vU; varying float vE, vF; uniform sampler2D tL, tD; uniform vec3 uSun; uniform float uAsp, uFl; void main(){ vU=position.xy*0.5+0.5; float l=texture2D(tL,vec2(0.5)).r; vE=l>0.0&&l<50.0?clamp(pow(0.36/max(l,0.05),0.42),0.82,1.34):1.0; vF=0.0; if(uFl>0.5&&uSun.z>0.0){ for(int i=0;i<16;i++){ float a=float(i)*2.4, q=0.016*sqrt((float(i)+0.5)/16.0); vec2 u=uSun.xy+vec2(cos(a)/uAsp,sin(a))*q; if(u.x>0.0&&u.x<1.0&&u.y>0.0&&u.y<1.0) vF+=step(0.99999,textureLod(tD,u,0.0).x)/16.0; } vF*=uSun.z; } gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: `varying vec2 vU; varying float vE, vF; uniform sampler2D t,b,r,ao,tD; uniform vec4 uK; uniform float uT,uAsp,uEx,uGr; uniform mat4 uPrev,uInv; uniform vec3 uSun;
        vec3 fit(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537, c=v*(0.983729*v+0.4329510)+0.238081; return a/c; }
        vec3 aces(vec3 c){ const mat3 I=mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777), O=mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602); return clamp(O*fit(I*(c*uEx/0.6)),0.0,1.0); }
        float ring(vec2 p, vec2 c, float R, float w){ float d=length((p-c)*vec2(uAsp,1.0)); return smoothstep(R+w,R,d)*smoothstep(R-w*3.0,R,d); }
        float disk(vec2 p, vec2 c, float R){ float d=length((p-c)*vec2(uAsp,1.0)); return smoothstep(R,R*0.25,d); }
        void main(){
          vec4 s0=texture2D(t,vU); vec3 c=s0.rgb;
          if(uK.x>0.001 && s0.a>0.5){ /* направленное размытие: скорость пикселя из глубины, бегун и центр кадра остаются резкими */
            float d=texture2D(tD,vU).x; vec4 w=uInv*vec4(vU*2.0-1.0,d*2.0-1.0,1.0); w/=w.w; vec4 q=uPrev*w; vec2 v=vU-(q.xy/q.w*0.5+0.5); v*=uK.x; float l=length(v); v*=min(1.0,0.026/max(l,1e-5))*smoothstep(0.12,0.46,length((vU-0.5)*vec2(1.0,0.9)));
            if(l>0.0008){ float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-0.5, n=1.0; for(int i=0;i<6;i++){ vec4 a=texture2D(t,vU-v*((float(i)+0.5+j)/6.0)); float k=step(0.5,a.a); c+=a.rgb*k; n+=k; } c/=n; } }
          c*=mix(1.0,texture2D(ao,vU).r,uK.w);
          c+=texture2D(b,vU).rgb*0.17*uK.y+texture2D(r,vU).rgb*vec3(1.0,0.80,0.56)*uK.z;
          if(vF>0.004){ vec2 ax=vec2(0.5)-uSun.xy; float f=vF*uGr; /* блики объектива вдоль оси солнце — центр */
            c+=f*(vec3(1.0,0.52,0.24)*ring(vU,uSun.xy+ax*1.46,0.085,0.010)*0.045+vec3(0.35,0.85,0.90)*disk(vU,uSun.xy+ax*0.62,0.030)*0.050+vec3(1.0,0.70,0.36)*disk(vU,uSun.xy+ax*1.18,0.052)*0.034+vec3(0.55,0.66,1.0)*disk(vU,uSun.xy+ax*1.86,0.105)*0.026+vec3(1.0,0.45,0.25)*disk(vU,uSun.xy+ax*2.2,0.022)*0.06);
            vec2 e=(vU-uSun.xy)*vec2(uAsp,1.0); c+=f*vec3(1.0,0.78,0.52)*exp(-abs(e.y)*230.0)*exp(-abs(e.x)*3.4)*0.20; }
          c*=vE; float l=dot(c,vec3(0.2126,0.7152,0.0722));
          c=mix(vec3(l),c,1.14); float sh=1.0-smoothstep(0.0,0.30,l); c=mix(c,c*vec3(0.90,1.0,1.13)+vec3(0.0016,0.0026,0.0044),sh*0.65*uGr); c=mix(c,c*vec3(1.05,1.0,0.94),smoothstep(0.35,1.4,l)*0.5*uGr);
          c=aces(max(c,0.0)); c=mix(c,c*c*(3.0-2.0*c),0.16);
          c=mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(0.41666))-0.055,step(0.0031308,c));
          gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-0.5)/190.0,1.0); }` });
    this.mFx = mk(`uniform sampler2D t; uniform vec2 px; float L(vec3 c){ return dot(c,vec3(0.299,0.587,0.114)); }
      void main(){ vec3 m=texture2D(t,vU).rgb; float a=L(texture2D(t,vU+vec2(-1,-1)*px).rgb), b=L(texture2D(t,vU+vec2(1,-1)*px).rgb), c=L(texture2D(t,vU+vec2(-1,1)*px).rgb), d=L(texture2D(t,vU+vec2(1,1)*px).rgb), e=L(m), lo=min(e,min(min(a,b),min(c,d))), hi=max(e,max(max(a,b),max(c,d)));
        if(hi-lo<max(0.035,hi*0.11)){ gl_FragColor=vec4(m,1.0); return; } vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float k=max((a+b+c+d)*0.03125,0.0078); g=clamp(g/(min(abs(g.x),abs(g.y))+k),-8.0,8.0)*px;
        vec3 A=0.5*(texture2D(t,vU+g*(1.0/3.0-0.5)).rgb+texture2D(t,vU+g*(2.0/3.0-0.5)).rgb), B=A*0.5+0.25*(texture2D(t,vU-g*0.5).rgb+texture2D(t,vU+g*0.5).rgb); float l=L(B); gl_FragColor=vec4(l<lo||l>hi?A:B,1.0); }`, { t: T(), px: v2() });
    const one = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.lum = [one(), one()]; this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.vp = new THREE.Matrix4(); this.pv = new THREE.Matrix4(); this.cut = true;
  },
  start() { const m = Prof.d.set.gfx; return m === 'fast' ? 5 : m === 'high' ? 0 : TOUCH ? 3 : (devicePixelRatio || 1) > 1.5 ? 2 : 1; },
  /* собрать действующее качество из уровня и переключателей игрока */
  apply(lvl = this.lvl) {
    this.lvl = clamp(lvl, 0, this.levels.length - 1); const L = this.levels[this.lvl], s = Prof.d.set; Object.assign(Q, { shadow: s.shadow ? L.sm : 0, probe: L.probe, mirror: s.refl ? L.mir : 0, refl: s.refl, ao: !!L.ao, rays: s.rays && !!L.rays, bloom: s.bloom, blur: L.blur ? s.blur : 0 }); this.size();
  },
  free() { for (const r of [this.rt, this.ray, this.aoA, this.aoB, this.ldr, ...(this.b || [])]) if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } this.rt = this.ray = this.aoA = this.aoB = this.ldr = null; this.b = []; },
  size() {
    const L = this.levels[this.lvl], w = VIEW.w, h = VIEW.h, pr = L.pr; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (Studio.cam) { Studio.cam.aspect = w / h; Studio.cam.updateProjectionMatrix(); } const W2 = Math.max(2, Math.floor(w * pr)), H2 = Math.max(2, Math.floor(h * pr)); Particles.mat().uniforms.uH.value = H2;
    for (const l of [sun, Studio.key]) if (l) { l.castShadow = Q.shadow > 0; const m = l === sun ? Q.shadow : 1024; if (m && l.shadow.mapSize.x !== m) { l.shadow.mapSize.set(m, m); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }
    if (Probe.a) Probe.setSize(Q.probe); Mirror.size(W2, H2, this.ok ? Q.mirror : 0); this.w = W2; this.h = H2; this.cut = true; if (!this.ok) return; this.free();
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; const dt = new THREE.DepthTexture(W2, H2, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(W2, H2, { ...o, depthBuffer: true, samples: L.ms, depthTexture: dt }); let a = W2, c = H2; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); this.b.push(new THREE.WebGLRenderTarget(a, c, o)); } this.ray = new THREE.WebGLRenderTarget(Math.max(2, W2 >> 2), Math.max(2, H2 >> 2), o);
    if (Q.ao) { const q = { ...o, type: THREE.UnsignedByteType }; this.aoA = new THREE.WebGLRenderTarget(W2 >> 1, H2 >> 1, q); this.aoB = new THREE.WebGLRenderTarget(W2 >> 1, H2 >> 1, q); } if (!L.ms) this.ldr = new THREE.WebGLRenderTarget(W2, H2, { ...o, type: THREE.UnsignedByteType });
  },
  pass(m, rt) { this.q.material = m; renderer.setRenderTarget(rt); renderer.render(this.sc, this.cam); },
  render(sc, cam, dt, blur = 0, o = {}) {
    if (!this.ok) { renderer.setRenderTarget(null); renderer.render(sc, cam); return; }
    renderer.setRenderTarget(this.rt); renderer.render(sc, cam); const au = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const st = !!o.studio, tan = Math.tan(cam.fov * PI / 360), dep = m => { m.uniforms.tD.value = this.rt.depthTexture; m.uniforms.uNF.value.set(cam.near, cam.far); m.uniforms.uTan.value.set(tan * cam.aspect, tan); };
    if (Q.ao) { const u = this.mAO.uniforms; dep(this.mAO); u.px.value.set(1 / this.aoA.width, 1 / this.aoA.height); this.pass(this.mAO, this.aoA); const v = this.mAB.uniforms; dep(this.mAB); v.t.value = this.aoA.texture; v.px.value.copy(u.px.value); this.pass(this.mAB, this.aoB); }
    let src = this.rt; if (Q.bloom || Q.rays) this.b.forEach((r, i) => { if (!Q.bloom && i > 1) return; const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.mDown, r); src = r; });
    _a.copy(cam.position).addScaledVector(SUN, 300).project(cam); cam.getWorldDirection(_b); const f = _b.dot(SUN), sx = _a.x * .5 + .5, sy = _a.y * .5 + .5, rk = !st && Q.rays && f > 0 ? sstep(.1, .55, f) * .32 : 0; if (rk > 0) { const u = this.mRay.uniforms; u.sun.value.set(sx, sy); u.k.value = rk; u.t.value = this.b[1].texture; this.pass(this.mRay, this.ray); }
    renderer.autoClear = false; if (Q.bloom) for (let i = this.b.length - 1; i > 0; i--) { const v = this.mUp.uniforms; v.t.value = this.b[i].texture; v.px.value.set(1 / this.b[i].width, 1 / this.b[i].height); v.k.value = .82; this.pass(this.mUp, this.b[i - 1]); } renderer.autoClear = au;
    const lu = this.mLum.uniforms; lu.t.value = this.rt.texture; lu.tP.value = this.lum[0].texture; lu.r.value = this.cut ? 1 : damp(1.7, dt); this.pass(this.mLum, this.lum[1]); this.lum.reverse();
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.cut) this.pv.copy(this.vp); const O = this.mOut.uniforms; dep(this.mOut); O.t.value = this.rt.texture; O.b.value = Q.bloom ? this.b[0].texture : this.black; O.r.value = rk > 0 ? this.ray.texture : this.black; O.ao.value = Q.ao ? this.aoB.texture : this.white; O.tL.value = this.lum[0].texture; O.uK.value.set(blur * Q.blur * clamp(.0167 / Math.max(dt, .004), .3, 2), Q.bloom ? 1 : 0, 1, 1); O.uPrev.value.copy(this.pv); O.uInv.value.copy(this.vp).invert(); O.uSun.value.set(sx, sy, !st && f > .2 ? sstep(.2, .5, f) : 0); O.uAsp.value = cam.aspect; O.uFl.value = Prof.d.set.rays && !st ? 1 : 0; O.uEx.value = renderer.toneMappingExposure; O.uGr.value = st ? .35 : 1;
    if (this.ldr) { this.pass(this.mOut, this.ldr); const u = this.mFx.uniforms; u.t.value = this.ldr.texture; u.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mFx, null); } else this.pass(this.mOut, null);
    renderer.setRenderTarget(null); this.pv.copy(this.vp); this.cut = false; renderer.shadowMap.autoUpdate = sh;
  },
  /* --- автокачество ---
     Медиана кадров за секунду сравнивается с реальной частотой экрана. Снижаем после двух плохих
     секунд подряд; повышаем пробно, а после неудачной пробы ждём вдвое дольше */
  A: { buf: [], bad: 0, good: 0, wait: 8, since: 0, hz: 1e9, tried: 0, cap: 0, ref: 0, same: 0, log: [] },
  adapt(ms) {
    if (ms > 250) return; const a = this.A; a.buf.push(ms); let s = 0; for (const v of a.buf) s += v; if (s < 1000) return; const b = a.buf.slice().sort((x, y) => x - y), med = b[b.length >> 1], avg = s / b.length, p90 = b[Math.floor(b.length * .9)]; a.buf.length = 0; this.fpsV = 1000 / avg; a.hz = Math.min(a.hz, Math.max(med, 4)); a.since++;
    const start_ = this.start(); if (Prof.d.set.gfx !== 'auto' && !(Prof.d.set.gfx === 'fast' && this.lvl >= 5) || G.fixQ || document.hidden) return; const T = a.cap || clamp(a.hz, 16.7, 21), lo = Prof.d.set.gfx === 'fast' ? 5 : 0;
    if (avg > T * 1.17 || p90 > T * 1.75) { a.bad++; a.good = 0; } else if (avg < T * 1.06) { a.good++; a.bad = 0; } else a.bad = Math.max(0, a.bad - 1);
    if (a.bad >= 2 && a.since > 2 && !a.cap) { // режим энергосбережения держит ровно 30 кадров: качество тут ни при чём, возвращаем его
      if (med > 31 && med < 36 && p90 < 40 && a.ref && Math.abs(med - a.ref) < 1.4) { if (++a.same >= 2) { a.cap = 33.6; a.ref = a.same = 0; this.step(start_ - this.lvl); return; } } else a.same = 0; a.ref = med; }
    if (a.bad >= 2 && a.since > 2 && this.lvl < this.levels.length - 1) { if (a.tried && a.since < 9) a.wait = Math.min(160, a.wait * 2); a.tried = 0; this.step(avg > T * 2 ? 2 : 1); }
    else if (a.good >= a.wait && this.lvl > lo && (P.combo === 0 || a.good > a.wait + 12)) { a.tried = 1; this.step(-1); } else if (a.tried && a.since > 20) { a.tried = 0; a.wait = Math.max(8, a.wait * .6); }
  },
  step(d) { const a = this.A, was = this.lvl; a.bad = a.good = 0; a.since = 0; this.apply(this.lvl + d); a.log.push([was, this.lvl]); if (a.log.length > 40) a.log.shift(); }
};
