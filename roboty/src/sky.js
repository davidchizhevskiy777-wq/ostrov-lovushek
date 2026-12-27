// Время суток, погода, свечение и отражения. q: качество графики 0..2.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
export const TIMES = [
  { n: 'день', sun: '#fff0d2', k: 2.7, hemi: .75, env: .75, rim: .9, pos: [-7, 14, 7], mix: null },
  { n: 'закат', sun: '#ffa45c', k: 2.9, hemi: .5, env: .55, rim: 1.3, pos: [-13, 7.5, 4], mix: ['#ff7f5c', .6] },
  { n: 'ночь', sun: '#9dbcff', k: .95, hemi: .2, env: .22, rim: 2.4, pos: [6, 15, 5], mix: ['#141c44', .86] },
];
const KIND = { ice: ['snow', 420], roof: ['rain', 500], fire: ['ash', 260], dock: ['rain', 420], press: ['ember', 160] };
export function sky(scene, L, renderer) {
  const S = { t: { value: 0 }, h: { value: 800 } }, sets = {}, bg = new T.Color(), mx = new T.Color(); let cur = null, comp = null, bloom = null, refl = null;
  const weather = id => { const [kind, n] = KIND[id]; if (sets[kind]) return sets[kind]; const line = kind === 'rain', P = [], E = []; for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 34, y = Math.random() * 16, z = (Math.random() - .5) * 34, s = Math.random(); P.push(x, y, z); E.push(s, 0); if (line) { P.push(x, y, z); E.push(s, 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('e', new T.Float32BufferAttribute(E, 2)); const up = kind === 'ash' || kind === 'ember', sp = { rain: 17, snow: 1.9, ash: -1.5, ember: -2.6 }[kind], col = { rain: '.72,.84,1.', snow: '1.,1.,1.', ash: '1.,.45,.12', ember: '1.,.6,.2' }[kind];
    const m = new T.ShaderMaterial({ uniforms: S, transparent: true, depthWrite: false, blending: up ? T.AdditiveBlending : T.NormalBlending, vertexShader: `attribute vec2 e;uniform float t,h;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*${sp.toFixed(2)}*(.7+e.x*.6),16.)-1.;p.x+=${line ? 'e.y*.05' : 'sin(t*(.5+e.x)+e.x*40.)*.8'};p.y+=e.y*.62;a=${line ? '.34' : '.85'}*smoothstep(-1.,.5,p.y)*(1.-smoothstep(12.,15.,p.y));vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min((.05+e.x*.09)*h*projectionMatrix[1][1]/-q.z,h*.03);}`, fragmentShader: `varying float a;void main(){${line ? 'float k=1.;' : 'float k=smoothstep(.5,.1,length(gl_PointCoord-.5));'}gl_FragColor=vec4(${col},a*k);}` });
    const o = line ? new T.LineSegments(g, m) : new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; scene.add(o); return sets[kind] = o; };
  return {
    S, set(id, A, ti, q) { const D = TIMES[ti]; bg.set(A.c[2]); if (D.mix) bg.lerp(mx.set(D.mix[0]), D.mix[1]); scene.background.copy(bg); scene.fog.color.copy(bg); L.sun.color.set(D.sun); L.sun.intensity = D.k; L.sun.position.set(...D.pos); L.hemi.intensity = D.hemi; L.rim.intensity = D.rim; scene.environmentIntensity = D.env; if (cur) cur.visible = false; cur = KIND[id] && q ? weather(id) : null; if (cur) cur.visible = true;
      const want = q > 1 && (id === 'ice' || id === 'roof' || id === 'dock'); if (want && !refl) { refl = new Reflector(new T.CircleGeometry(1, 64), { textureWidth: 512, textureHeight: 512, multisample: 0, shader: { name: 'ice', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, k: { value: .3 } }, vertexShader: Reflector.ReflectorShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse;uniform float k;varying vec4 vUv;\n#include <common>\n#include <dithering_pars_fragment>\nvoid main(){vec2 u=vUv.xy/vUv.w;vec3 c=vec3(0.);for(int i=0;i<5;i++)c+=min(texture2D(tDiffuse,u+vec2(0.,float(i)-2.)*.004).rgb,vec3(1.5))*.2;gl_FragColor=vec4(c,k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' } }); refl.material.transparent = true; refl.material.depthWrite = false; refl.rotation.x = -Math.PI / 2; refl.position.y = .012; refl.renderOrder = 1; scene.add(refl); }
      if (refl) { refl.visible = want; refl.scale.setScalar(A.R - .1); refl.material.uniforms.k.value = id === 'ice' ? .34 : .2; } },
    tick(dt, h) { S.t.value += dt; S.h.value = h; },
    // свечение ярких мест: огонь, лазер, лава, глаза
    size(w, h, r, cam, q) { if (q < 1) { comp?.dispose(); bloom?.dispose(); comp = bloom = null; return; } if (!comp) { comp = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new T.Vector2(64, 64), .34, .4, 2.3); comp.addPass(bloom); comp.addPass(new OutputPass()); } comp.setPixelRatio(r); comp.setSize(w, h); bloom.setSize(w * r * (q > 1 ? 1 : .6), h * r * (q > 1 ? 1 : .6)); },
    draw(cam) { if (comp) comp.render(); else renderer.render(scene, cam); }, get on() { return !!comp; },
  };
}
