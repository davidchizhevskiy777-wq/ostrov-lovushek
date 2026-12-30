import * as T from 'three';
import { U, texReady, clamp, lerp } from './core.js';
import { TX } from './assets.js';
import * as W from './world.js';
import { terrain, plants, river, sky, G } from './ground.js';
import { planted } from './trees.js';
import { Gfx } from './gfx.js';
import { materials, MT } from './build.js';
import * as PL from './places.js';
import * as LV from './life.js';
import { atmos, progress, cur } from './atmos.js';

const $ = id => document.getElementById(id), log = (...a) => window.__log && window.__log.push(a.join(' '));
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.autoClear = false; renderer.info.autoReset = false; $('view').appendChild(renderer.domElement);
const gfx = new Gfx(renderer), scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 2, .1, 2600); scene.matrixWorldAutoUpdate = true;
let VW = 0, VH = 0, ratio = 1;
function resize() { VW = innerWidth; VH = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(VW, VH); cam.aspect = VW / VH; cam.updateProjectionMatrix(); gfx.size(Math.round(VW * ratio), Math.round(VH * ratio)); }
let L = {};
async function boot() {
  const t0 = performance.now(), step = n => log(n, Math.round(performance.now() - t0)); await texReady(); U.uNz.value = TX.noise; step('tex'); materials(); W.buildLand(); step('land'); L.flora = planted(scene, TX); step('trees'); W.buildMask(); step('mask'); L.terr = terrain(scene, TX); step('terr'); L.pl = plants(scene, TX); L.riv = river(scene, TX); L.sky = sky(scene); step('rest'); L.bridge = PL.bridge(scene); L.rocks = PL.stones(scene); L.road = PL.roadside(scene); L.castle = PL.castle(scene); L.inn = PL.tavern(scene); L.flora.all.push(...L.rocks); step('places'); L.wx = LV.weather(scene); L.motes = LV.motes(scene); L.bf = LV.butterflies(scene); L.birds = LV.birds(scene); L.smoke = LV.smoke(scene, L.inn.chimney); step('life'); resize(); addEventListener('resize', resize); window.__ready = 1; }
function lampsNear(e, t, k) { // выбрать ближайшие огни и плавно гасить дальние
  const A = PL.lights, n = U.uLP.value.length; for (const l of A) l.d = Math.hypot(l.x - e.x, l.y - e.y, l.z - e.z) - l.R * .5; A.sort((a, b) => a.d - b.d); const cut = A[n - 1] ? A[n - 1].d : 1e9; for (let i = 0; i < n; i++) { const l = A[i], P = U.uLP.value[i], C = U.uLC.value[i]; if (!l || k < .01) { P.set(0, -999, 0, 1); C.set(0, 0, 0); continue; } const f = k * clamp((cut - l.d) / 6 + (A.length <= n - 1 ? 1 : 0)) * (1 - l.fl + l.fl * (Math.sin(t * 9 + l.ph) * Math.sin(t * 5.3 + l.ph * 2) + .3)); P.set(l.x, l.y, l.z, l.R); C.set(l.c[0] * f, l.c[1] * f, l.c[2] * f); } }
const fwd = new T.Vector3(), sides = [new T.Vector3(), new T.Vector3()];
function view(cam, s) { // подготовить всё вокруг камеры и нарисовать кадр
  atmos(s, gfx); cam.updateMatrixWorld(); const e = cam.position; lampsNear(e, U.uT.value, cur.lamp); U.uEye.value.copy(e); fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); const h = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / h, fz = fwd.z / h, hf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .06 + Math.abs(fwd.y) * .8, c = Math.cos(hf), n = Math.sin(hf); sides[0].set(fx * n - fz * c, 0, fz * n + fx * c); sides[1].set(fx * n + fz * c, 0, fz * n - fx * c);
  LV.LF.uCR.value.set(1, 0, 0).applyQuaternion(cam.quaternion); LV.LF.uCU.value.set(0, 1, 0).applyQuaternion(cam.quaternion); LV.LF.uTop.value.set(fx * 8, 1.5, fz * 8, 0); LV.LF.uK.value.set(1 - cur.night, clamp((cur.night - .3) * 2.4) * clamp(1.05 - cur.rain * 1.4), clamp(.75 - cur.rain) * .8, cur.rain); L.wx.rain.visible = L.wx.splash.visible = cur.rain > .01; L.motes.fly.visible = LV.LF.uK.value.y > .01; L.motes.pollen.visible = cur.night < .95; L.bf.visible = L.birds.visible = cur.night < .3;
  const pl = L.pl, set = (o, k) => o.userData.tile.value.set(o.userData.S, e.x + fx * o.userData.S * k, e.z + fz * o.userData.S * k, o.userData.tile.value.w); set(pl.near, .4); set(pl.mid, .4); set(pl.flowers, .4); set(pl.ferns, .4); const q = pl.near.userData.tile.value; G.uNear.value.set(q.y, q.z, q.x / 2, 0);
  const shc = { x: e.x + fx * 26, z: e.z + fz * 26 }; for (const f of L.flora.all) f.update(e, sides, shc, 82, 1);
  gfx.shadow(scene, e, { x: fx, z: fz }); G.uReflY.value = cur.ry; gfx.reflect(scene, cam, cur.ry, () => L.flora.all.forEach(f => f.refl()), () => L.flora.all.forEach(f => f.main())); gfx.render(scene, cam);
}
window.__shot = (x, y, z, tx, ty, tz, t = 3, s) => { U.uT.value = t; cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); renderer.info.reset(); view(cam, s ?? progress(z)); const i = renderer.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
window.__g = { W, U, L, gfx, cam, scene, renderer, T, G, resize }; boot().catch(e => { window.__err = e.stack; console.error(e.stack); });
