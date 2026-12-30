// Полная серия: собирает строителя, запускает части параллельно и пишет сводку в reports/
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
const out = mkdtempSync(join(tmpdir(), 'mw-')), n = Math.max(1, availableParallelism() - 1); mkdirSync('reports', { recursive: true }); for (const f of readdirSync('reports')) if (/^(batch|habits)\.\d+\.jsonl?$/.test(f)) rmSync('reports/' + f);
await build({ entryPoints: ['scripts/batch.ts', 'scripts/habits.ts', 'scripts/report.ts'], bundle: true, platform: 'node', format: 'esm', outdir: out, outExtension: { '.js': '.mjs' }, logLevel: 'error' });
const run = a => new Promise((ok, no) => spawn(process.execPath, a, { stdio: 'inherit' }).on('exit', c => c ? no(new Error('код ' + c)) : ok()));
await Promise.all(Array.from({ length: n }, (_, i) => run([join(out, 'batch.mjs'), i, n, `reports/batch.${i}.jsonl`])));
await Promise.all(Array.from({ length: n }, (_, i) => run([join(out, 'habits.mjs'), i, n, `reports/habits.${i}.json`]))); await run([join(out, 'report.mjs')]);
