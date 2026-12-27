// Свет и отражения: студия с мягкими лампами, чтобы лак и металл блестели.
import * as T from 'three';
export function environment(renderer) {
  const s = new T.Scene(), add = (w, h, x, y, z, k, c = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){vec3 c=mix(vec3(.34,.26,.2),vec3(.95,.82,.6),smoothstep(-.5,.0,n.y));c=mix(c,vec3(.42,.62,.85),smoothstep(.0,.8,n.y));gl_FragColor=vec4(c*.8,1.);}' })));
  add(7, 4, -7, 9, 5, 9, '#fff4de'); add(3, 8, 10, 4, 2, 5, '#dff0ff'); add(9, 1.2, 0, 5, -10, 6, '#ffe2b8'); add(1.2, 6, -10, 3, -4, 5); add(4, 4, 3, 11, -2, 5);
  return new T.PMREMGenerator(renderer).fromScene(s, .02).texture;
}
export function lights(scene, size = 13, map = 2048) {
  const hemi = new T.HemisphereLight('#fff7e6', '#c98f52', .75), sun = new T.DirectionalLight('#fff0d2', 2.7), rim = new T.DirectionalLight('#8fd0ff', .9); sun.position.set(-7, 14, 7); rim.position.set(8, 5, -9);
  sun.castShadow = true; sun.shadow.mapSize.set(map, map); Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 45 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3; scene.add(hemi, sun, sun.target, rim); return { hemi, sun, rim };
}
