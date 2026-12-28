/* =====================================================================
   КАРНИЗ 2.0 — паркур по крышам. Three.js r160 внутри сборки, ни одного внешнего файла.
   01 ядро · 02 профиль · 03 текстуры · 04 небо, вода, отражения · 05 сборщик геометрии
   06 предметы на крышах · 07 трасса · 08 город · 09 физика · 10 портной (модели) · 11 персонажи
   12 экипировка · 13 позы и IK · 14 эффекты · 15 звук · 16 камера · 17 ввод · 18 постобработка
   19 примерочная · 20 призрак · 21 HUD · 22 экраны · 23 главный цикл
   ===================================================================== */
const $ = id => document.getElementById(id);
const DEV = location.hash.startsWith('#dev');

function fail(text) { const e = $('err'); e.hidden = false; e.firstElementChild.textContent = text; throw new Error(text); }
const progress = async (p, text) => { $('bar').firstElementChild.style.transform = `scaleX(${p})`; $('loadt').textContent = text; await new Promise(r => setTimeout(r, 12)); };

/* ---------- Утилиты ---------- */
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sstep = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + (b - a) * Math.random();
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || location.hash.includes('touch');
if (TOUCH) document.body.classList.add('tch');

/* Время: сначала округляем до десятых целиком, потом делим на минуты, иначе 59.96 даёт 0:60.0 */
function fmt(t) { const d = Math.round(t * 10), m = Math.floor(d / 600), s = (d - m * 600) / 10; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; }
function fmtDelta(t) { const d = Math.round(Math.abs(t) * 100) / 100; return (t < 0 && d > 0 ? '−' : '+') + d.toFixed(2) + ' с'; }
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
const num = n => Math.round(n).toLocaleString('ru-RU');

/* ---------- Рендерер: один на всю игру, включая примерочную и превью магазина ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false }); }
catch (e) { fail('Браузер не отдал WebGL. Включи аппаратное ускорение и обнови страницу.'); }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const MAXANI = Math.min(TOUCH ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.2, 700);
/* Солнце: впереди и справа от основного направления, 21° над горизонтом */
const SUN = V3(Math.sin(0.70) * Math.cos(0.37), Math.sin(0.37), -Math.cos(0.70) * Math.cos(0.37)).normalize();

/* ---------- Размер экрана ----------
   iOS отдаёт приложению с иконки весь экран, только пока страница не короче экрана: иначе внизу
   остаётся полоса высотой со строку часов. Поэтому в режиме приложения высоту держим сами. */
const VIEW = { w: 1, h: 1, on: [] };
function appHeight() {
  if (!navigator.standalone) return 0;
  const w = innerWidth, h = innerHeight, a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), up = w < h, H = up ? b : a;
  return w === (up ? a : b) && H - h >= 0 && H - h <= 120 ? H : 0;
}
function measure() {
  const full = appHeight(), E = document.documentElement; E.style.setProperty('--H', full + 'px'); E.classList.toggle('tall', !!full); if (full && (scrollX || scrollY)) scrollTo(0, 0);
  const c = renderer.domElement; return [Math.max(2, c.clientWidth || innerWidth), Math.max(2, c.clientHeight || innerHeight)];
}
function resized(force) { const [w, h] = measure(); if (!force && w === VIEW.w && h === VIEW.h) return; VIEW.w = w; VIEW.h = h; document.body.classList.toggle('port', h > w); for (const f of VIEW.on) f(w, h); }
function watchSize() {
  const again = () => { resized(); setTimeout(resized, 120); setTimeout(resized, 420); };
  addEventListener('resize', () => resized()); addEventListener('scroll', () => { if (scrollX || scrollY) scrollTo(0, 0); });
  for (const e of ['orientationchange', 'pageshow', 'fullscreenchange']) addEventListener(e, again); document.addEventListener('visibilitychange', again);
  if (window.ResizeObserver) new ResizeObserver(() => resized()).observe(renderer.domElement); setTimeout(resized, 700); setTimeout(resized, 2200);
}
