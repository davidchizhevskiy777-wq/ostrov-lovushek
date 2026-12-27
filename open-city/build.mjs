import { build } from 'esbuild'; import fs from 'fs';
const dir = new URL('.', import.meta.url).pathname; process.chdir(dir);
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'none' });
const f = (s, w, u) => `@font-face{font-family:Rubik;font-weight:${w};unicode-range:${u};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/rubik/files/rubik-${s}-${w}-normal.woff2`, 'base64')})}`;
const fonts = [500, 800].flatMap(w => [f('cyrillic', w, 'U+0400-04FF'), f('latin', w, 'U+0000-03FF,U+2000-22FF')]).join('');
const h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CODE*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log((h.length / 1024 | 0) + ' KB');
