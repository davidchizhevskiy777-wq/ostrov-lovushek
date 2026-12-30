// Время суток и погода зависят от того, как далеко ты ушёл по дороге: солнечный луг, золотой час у реки, сумерки, ночь и дождь.
import * as T from 'three';
import { U, clamp, lerp, sstep } from './core.js';
import { G } from './ground.js';
import { S, P, INN } from './world.js';

export const base = { az: 34, el: 33, sunC: [3.5, 2.75, 1.62], sky: [.46, .6, .66], gnd: [.2, .235, .09], fogC: [.42, .56, .44], fogS: [.85, .62, .24], fog: [.0032, .045, 3, .97], skyT: [.13, .32, .62], skyH: [.62, .76, .74], cloud: [.5, 1, .85, 1], wet: 0, rain: 0, night: 0, star: 0, vol: [.0095, .05, .35, 75], grade: [1.18, 1.14, .11, .34], lf: [.0, .02, -.015], kg: [1.04, 1.01, .93], ex: .92, wind: .8, ry: 0, lamp: 0, glow: 0 };
const ROAD = [
  { s: 0, ...base },
  { s: S.lane0 + .06, ...base, az: 40, el: 30, sky: [.68, .84, .82], gnd: [.27, .31, .13], ex: 1.05, vol: [.02, .05, .4, 75], fogC: [.42, .54, .42] },
  { s: S.lane1 + .03, ...base, az: 50, el: 21, sunC: [3.9, 2.55, 1.15], sky: [.52, .6, .62], fogC: [.6, .56, .4], fogS: [1.5, .9, .3], skyT: [.15, .3, .55], skyH: [.86, .74, .55], vol: [.016, .05, .4, 75] },
  { s: S.river, ...base, az: 73, el: 13, sunC: [4.1, 2.2, .78], sky: [.36, .42, .5], gnd: [.2, .17, .08], fogC: [.58, .47, .36], fogS: [1.7, .8, .22], fog: [.0032, .05, 1, .95], skyT: [.15, .27, .5], skyH: [.98, .7, .42], cloud: [.46, 1.1, .9, 1], vol: [.010, .06, .5, 75], grade: [1.12, 1.12, .13, .36], kg: [1.06, 1, .9] },
  { s: S.river + .05, ...base, az: 80, el: 8, sunC: [2.6, 1.05, .3], sky: [.27, .3, .42], gnd: [.11, .1, .07], fogC: [.42, .33, .34], fogS: [1.2, .45, .16], fog: [.0065, .05, 1, .97], skyT: [.12, .18, .38], skyH: [.72, .46, .38], cloud: [.42, 1, .92, 1], vol: [.018, .07, .4, 70], lamp: .35, glow: .4, grade: [1.08, 1.12, .14, .4] },
  { s: S.wood + .035, ...base, az: 84, el: 5, sunC: [0, 0, 0], sky: [.13, .175, .25], gnd: [.045, .055, .05], fogC: [.066, .108, .135], fogS: [.03, .02, .02], fog: [.012, .05, 2, .985], skyT: [.045, .075, .15], skyH: [.12, .16, .22], cloud: [.36, .6, .9, 1], star: .25, vol: [.03, .08, .4, 60], night: .75, lamp: .9, glow: 1, wet: .25, rain: .0, grade: [1.02, 1.12, .16, .45], lf: [-.035, .012, .03], kg: [1, 1, 1], ex: 1.12, wind: .9, ry: 2.4 },
  { s: S.wood + .04, ...base, az: -38, el: 55, sunC: [0, 0, 0], sky: [.13, .175, .25], gnd: [.045, .055, .05], fogC: [.066, .108, .135], fogS: [0, 0, 0], fog: [.012, .05, 2, .985], skyT: [.045, .075, .15], skyH: [.12, .16, .22], cloud: [.35, .6, .92, 1], star: .25, vol: [.03, .08, .4, 60], night: .78, lamp: .95, glow: 1, wet: .3, rain: .04, grade: [1.02, 1.12, .16, .45], lf: [-.035, .012, .03], kg: [1, 1, 1], ex: 1.15, wind: .9, ry: 2.4 },
  { s: S.deep - .02, ...base, az: -38, el: 55, sunC: [.13, .2, .29], sky: [.068, .1, .135], gnd: [.02, .027, .026], fogC: [.022, .044, .055], fogS: [0, 0, 0], fog: [.02, .05, 2, .99], skyT: [.022, .037, .062], skyH: [.045, .07, .09], cloud: [.3, .4, .95, 1], vol: [.036, .09, .2, 55], night: 1, lamp: 1, glow: 1, wet: 1, rain: .75, grade: [1.02, 1.12, .19, .5], lf: [-.04, .012, .04], kg: [1.02, 1, .98], ex: 1.3, wind: 1.15, ry: 2.9 },
  { s: 1, ...base, az: -38, el: 55, sunC: [.13, .2, .3], sky: [.06, .092, .13], gnd: [.02, .026, .026], fogC: [.022, .042, .056], fogS: [0, 0, 0], fog: [.019, .05, 3, .99], skyT: [.02, .034, .06], skyH: [.04, .062, .085], cloud: [.3, .4, .95, 1], vol: [.036, .09, .19, 55], night: 1, lamp: 1, glow: 1, wet: 1, rain: 1, grade: [1.04, 1.12, .2, .5], lf: [-.04, .012, .04], kg: [1.03, 1, .97], ex: 1.3, wind: 1, ry: INN.y },
];
export const cur = { ...structuredClone(base) };
export const progress = z => { let a = 0, b = P.length - 1; if (z >= P[0].z) return 0; if (z <= P[b].z) return 1; while (b - a > 1) { const m = a + b >> 1; if (P[m].z > z) a = m; else b = m; } return (a + (P[a].z - z) / (P[a].z - P[b].z)) / (P.length - 1); };
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t);
export function atmos(s, gfx, K = ROAD) {
  let i = 0; while (i < K.length - 2 && s > K[i + 1].s) i++; const a = K[i], b = K[i + 1], t = sstep(0, 1, clamp((s - a.s) / (b.s - a.s))); for (const k in base) cur[k] = mix(a[k], b[k], t); apply(cur, gfx); return cur;
}
export function apply(c, gfx) {
  const az = c.az * Math.PI / 180, el = c.el * Math.PI / 180, v = (u, a, k = 1) => u.value.set(a[0] * k, a[1] * k, a[2] * k); U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); v(U.uSunC, c.sunC); v(U.uSkyA, c.sky); v(U.uGndA, c.gnd); v(U.uFogC, c.fogC); v(U.uFogS, c.fogS); U.uFog.value.set(...c.fog); v(G.uSkyT, c.skyT); v(G.uSkyH, c.skyH); G.uCloud.value.set(...c.cloud); G.uStar.value = c.star; U.uWet.value = c.wet; U.uRain.value = c.rain; U.uNight.value = c.night; U.uGlow.value = c.glow; U.uWind.value.z = c.wind;
  gfx.uVol.value.set(...c.vol); gfx.uG.value.set(...c.grade); v(gfx.uLf, c.lf); v(gfx.uKg, c.kg); gfx.uX.value.x = c.ex;
}
