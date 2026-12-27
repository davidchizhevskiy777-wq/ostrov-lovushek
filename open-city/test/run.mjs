// Все проверки параллельно; печатает строки и падает, если упала хоть одна
import { spawn } from 'child_process'; import { fileURLToPath } from 'url';
const D = fileURLToPath(new URL('.', import.meta.url)), L = [['city'], ['roofs'], ['parkour'], ['cars'], ['life', 0], ['life', 1], ['life', 2], ['life', 3]], q = [...L]; let bad = 0;
const go = async () => { while (q.length) { const [f, a] = q.shift(), t = Date.now(); await new Promise(r => { let o = ''; const p = spawn(process.execPath, [D + f + '.mjs', ...(a === undefined ? [] : [String(a)])]); p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); p.on('close', c => { if (c) bad++; console.log(`== ${f}${a ?? ''} ${((Date.now() - t) / 1000).toFixed(1)} с${c ? ' ОШИБКА' : ''}\n${o.trim()}`); r(); }); }); } };
await Promise.all([go(), go(), go()]); process.exitCode = bad ? 1 : 0;
