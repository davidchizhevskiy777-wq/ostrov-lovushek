// Полная серия: собирает строителя, запускает части параллельно и пишет сводку в reports/
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
const out = mkdtempSync(join(tmpdir(), 'mw-')), n = Math.max(1, availableParallelism() - 1); mkdirSync('reports', { recursive: true });
await build({ entryPoints: ['scripts/batch.ts', 'scripts/report.ts'], bundle: true, platform: 'node', format: 'esm', outdir: out, outExtension: { '.js': '.mjs' }, logLevel: 'error' });
const run = a => new Promise((ok, no) => spawn(process.execPath, a, { stdio: 'inherit' }).on('exit', c => c ? no(new Error('код ' + c)) : ok()));
await Promise.all(Array.from({ length: n }, (_, i) => run([join(out, 'batch.mjs'), i, n, `reports/batch.${i}.jsonl`]))); await run([join(out, 'report.mjs')]);
