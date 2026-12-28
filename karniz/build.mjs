/* Сборка «Карниза»: модули из src/js склеиваются в один скрипт, Three.js и шрифты кладутся внутрь.
   Выход:  app/        — веб-приложение (index.html, app.js, style.css, манифест, иконки, офлайн-кэш)
           karniz.html — та же игра одним файлом, без внешних зависимостей */
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';
const D = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(D, f), 'utf8'), out = (f, s) => { const p = path.join(D, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const VER = JSON.parse(rd('package.json')).version;

/* 1. Код: общая область видимости, поэтому порядок файлов = порядок имён */
const files = fs.readdirSync(path.join(D, 'src/js')).filter(f => f.endsWith('.js')).sort();
const src = "import * as THREE from 'three';\n" + files.map(f => `/* === ${f} === */\n` + rd('src/js/' + f)).join('\n');
const r = await build({ stdin: { contents: src, resolveDir: D, sourcefile: 'karniz.js', loader: 'js' }, bundle: true, minify: !process.argv.includes('--dev'), write: false, format: 'iife', target: 'es2021', legalComments: 'none', charset: 'utf8', define: { __VER__: JSON.stringify(VER) } });
const code = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

/* 2. Шрифты: только нужные начертания, кириллица и латиница */
const FD = 'node_modules/@fontsource/', cond = 'sofia-sans-extra-condensed', text = 'sofia-sans', UR = { cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' };
const FONTS = [[cond, 'Sofia Sans Extra Condensed', 800, 'normal'], [cond, 'Sofia Sans Extra Condensed', 900, 'normal'], [cond, 'Sofia Sans Extra Condensed', 800, 'italic'], [cond, 'Sofia Sans Extra Condensed', 900, 'italic'], [text, 'Sofia Sans', 500, 'normal'], [text, 'Sofia Sans', 700, 'normal']];
const face = embed => FONTS.flatMap(([d, n, w, s]) => ['cyrillic', 'latin'].map(k => { const f = `${d}-${k}-${w}-${s}.woff2`, b = fs.readFileSync(path.join(D, FD, d, 'files', f)); if (!embed) { fs.mkdirSync(path.join(D, 'app/fonts'), { recursive: true }); fs.writeFileSync(path.join(D, 'app/fonts', f), b); } return `@font-face{font-family:"${n}";font-weight:${w};font-style:${s};font-display:swap;unicode-range:${UR[k]};src:url(${embed ? 'data:font/woff2;base64,' + b.toString('base64') : 'fonts/' + f}) format("woff2")}`; })).join('\n');

/* 3. Страница */
const css = rd('src/style.css'), html = rd('src/index.html');
const pwa = `<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">\n<link rel="icon" type="image/svg+xml" href="icons/icon.svg">`;
fs.rmSync(path.join(D, 'app'), { recursive: true, force: true });
const page = html.replace('<!--HEAD-->', () => pwa + '\n<link rel="stylesheet" href="style.css">').replace('<!--CODE-->', () => '<script src="app.js"></script>');
out('app/index.html', page); out('app/style.css', face(false) + '\n' + css); out('app/app.js', code);
const single = html.replace('<!--HEAD-->', () => `<style>\n${face(true)}\n${css}</style>`).replace('<!--CODE-->', () => `<script>${code}</script>`);
out('karniz.html', single);

/* 4. Манифест, иконки, офлайн-кэш */
const ic = path.join(D, 'src/static/icons'); if (fs.existsSync(ic)) fs.cpSync(ic, path.join(D, 'app/icons'), { recursive: true });
out('app/manifest.webmanifest', JSON.stringify({ name: 'Карниз', short_name: 'Карниз', description: 'Скоростной 3D-паркур по крышам', lang: 'ru', id: './', start_url: './', scope: './', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'landscape', background_color: '#141b28', theme_color: '#141b28', categories: ['games'], icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(path.join(D, 'app'), path.join(d, e.name)).split(path.sep).join('/')]);
const list = walk(path.join(D, 'app')).filter(f => f !== 'sw.js'), hash = createHash('md5'); for (const f of list) hash.update(fs.readFileSync(path.join(D, 'app', f)));
out('app/sw.js', rd('src/static/sw.js').replace('__HASH__', hash.digest('hex').slice(0, 10)).replace('__LIST__', JSON.stringify(['./', ...list])));
console.log(`app.js ${(code.length / 1024) | 0} КБ · karniz.html ${(single.length / 1024) | 0} КБ · файлов в app: ${list.length + 1}`);
