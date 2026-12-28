// Сборка «Битвы роботов»: node roboty/build.mjs. Готовая игра ложится рядом, в папку roboty.
import { build } from 'esbuild'; import fs from 'fs'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
const D = fileURLToPath(new URL('.', import.meta.url)), F = D + '../node_modules/@fontsource/';
const r = await build({ entryPoints: [D + 'src/game.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'none' });
const f = (dir, n, s, w, u) => `@font-face{font-family:"${n}";font-weight:${w};unicode-range:${u};src:url(data:font/woff2;base64,${fs.readFileSync(`${F}${dir}/files/${dir}-${s}-${w}-normal.woff2`, 'base64')})}`;
const fonts = [['rubik', 'Rubik', 500], ['russo-one', 'Russo One', 400]].flatMap(([d, n, w]) => [f(d, n, 'cyrillic', w, 'U+0400-04FF'), f(d, n, 'latin', w, 'U+0000-03FF,U+2000-22FF')]).join('');
const page = fs.readFileSync(D + 'src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CODE*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(D + '../dist', { recursive: true }); const ico = n => 'data:image/png;base64,' + fs.readFileSync(`${D}icon-${n}.png`, 'base64');
// отдельный файл несёт иконку в себе
fs.writeFileSync(D + '../dist/roboty.html', page.replace('<style>', () => `<link rel="icon" type="image/png" href="${ico(192)}"><link rel="apple-touch-icon" href="${ico(180)}"><style>`));
const h = page.replace('<style>', () => '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png"><style>'); fs.writeFileSync(D + 'index.html', h);
fs.writeFileSync(D + 'manifest.webmanifest', JSON.stringify({ name: 'Битва роботов', short_name: 'Роботы', lang: 'ru', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#ffc928', theme_color: '#ffc928', icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })) }));
const v = createHash('md5').update(h).digest('hex').slice(0, 8), sw = fs.readFileSync(D + '../sw.js', 'utf8').replace(/ostrov-[0-9a-f]{8}/, 'roboty-' + v).replace("startsWith('ostrov-')", "startsWith('roboty-')").replace("caches.match(e.request,{ignoreSearch:true})", "caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}))"); if (sw.includes('ostrov')) throw Error('sw.js изменился, проверь замену'); fs.writeFileSync(D + 'sw.js', sw); console.log((h.length / 1024 | 0) + ' KB');
