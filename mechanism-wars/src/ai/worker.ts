/// <reference lib="webworker" />
import { runJob, type Job } from './jobs';
type In = { id: number; job?: Job; cancel?: boolean };
const dead = new Set<number>(), ch = new MessageChannel(); let wake: (() => void) | null = null; ch.port1.onmessage = () => { const w = wake; wake = null; w?.(); };
const pause = () => new Promise<void>(r => { wake = r; ch.port2.postMessage(0); });
let chain = Promise.resolve();
async function exec(id: number, job: Job) {
  if (dead.has(id)) { dead.delete(id); return; }
  try { const g = runJob(job); let t = performance.now(), r = g.next(); while (!r.done) { if (r.value) postMessage({ id, p: r.value }); if (performance.now() - t > 12) { await pause(); t = performance.now(); if (dead.has(id)) { dead.delete(id); return; } } r = g.next(); } postMessage({ id, done: r.value }); } catch (e) { postMessage({ id, err: e instanceof Error ? e.message : String(e) }); }
}
onmessage = (e: MessageEvent<In>) => { const m = e.data; if (m.cancel) { dead.add(m.id); return; } if (m.job) chain = chain.then(() => exec(m.id, m.job!)); };
