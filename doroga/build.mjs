import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)); process.chdir(here); const { build } = createRequire(import.meta.url)('esbuild');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', legalComments: 'none', loader: { '.webp': 'dataurl', '.png': 'dataurl', '.glb': 'binary', '.woff2': 'dataurl' } });
let h = fs.readFileSync('src/index.html', 'utf8').replace('/*CODE*/', () => r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')); fs.writeFileSync('index.html', h); console.log((h.length / 1048576).toFixed(2) + ' MB');
