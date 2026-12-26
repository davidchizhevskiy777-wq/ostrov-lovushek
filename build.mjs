import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/game.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'none' });
const f = (s, w, u) => `@font-face{font-family:Rubik;font-weight:${w};unicode-range:${u};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/rubik/files/rubik-${s}-${w}-normal.woff2`, 'base64')})}`;
const fonts = [500, 800].flatMap(w => [f('cyrillic', w, 'U+0400-04FF'), f('latin', w, 'U+0000-03FF,U+2000-22FF')]).join('');
let h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CODE*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log((h.length / 1024 | 0) + ' KB');

// Сборка для установки на телефон: иконка, манифест и офлайн-кэш
const o = 'dist/app'; fs.mkdirSync(o, { recursive: true });
const link = '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png">';
h = h.replace('<style>', () => link + '<style>'); fs.writeFileSync(o + '/index.html', h);
fs.writeFileSync(o + '/manifest.webmanifest', JSON.stringify({ name: 'Остров ловушек', short_name: 'Остров', lang: 'ru', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#5fe3ea', theme_color: '#5fe3ea', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })) }));
const { createHash } = await import('crypto'); const ver = createHash('md5').update(h).digest('hex').slice(0, 8);
fs.writeFileSync(o + '/sw.js', `const C='ostrov-${ver}',F=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ostrov-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).catch(()=>e.request.mode==='navigate'?caches.match('index.html'):Response.error())))});
`);
fs.writeFileSync(o + '/.nojekyll', '');
