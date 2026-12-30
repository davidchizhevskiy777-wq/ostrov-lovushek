/** Связь с фоновыми вычислениями: номера заданий, отмена устаревших, запасной режим на главном потоке. */
import { runJob, type Job, type Progress, type Result } from '../ai/jobs';
export interface Task<T> { done: Promise<T>; cancel(): void; readonly alive: boolean }
type Entry = { ok: (v: unknown) => void; no: (e: Error) => void; p?: (p: Progress) => void; lane: number; job: Job };
export type MakeWorker = () => Worker;
export class Brain {
  private lanes: (Worker | null)[] = [null, null]; private wait = new Map<number, Entry>(); private n = 0; mode: 'worker' | 'main' = 'worker';
  constructor(private make: MakeWorker | null) { if (!make) this.mode = 'main'; }
  private lane(i: number): Worker | null {
    if (this.mode === 'main') return null; let w = this.lanes[i]; if (w) return w;
    try { w = this.make!(); } catch { this.mode = 'main'; return null; }
    w.onmessage = e => { const m = e.data as { id: number; p?: Progress; done?: unknown; err?: string }, q = this.wait.get(m.id); if (!q) return; if (m.p) { q.p?.(m.p); return; } this.wait.delete(m.id); if (m.err !== undefined) q.no(new Error(m.err)); else q.ok(m.done); };
    w.onerror = e => { e.preventDefault?.(); this.fallback(); }; this.lanes[i] = w; return w;
  }
  /** Поток не запустился: переносим незавершённое на главный поток. */
  private fallback() { if (this.mode === 'main') return; this.mode = 'main'; for (const w of this.lanes) w?.terminate(); this.lanes = [null, null]; for (const [id, q] of [...this.wait]) this.local(id, q); }
  private local(id: number, q: Entry) { const g = runJob(q.job); const go = () => { if (!this.wait.has(id)) return; const t = performance.now(); try { let r = g.next(); while (!r.done) { if (r.value) q.p?.(r.value); if (performance.now() - t > 7) { setTimeout(go, 4); return; } r = g.next(); } this.wait.delete(id); q.ok(r.value); } catch (e) { this.wait.delete(id); q.no(e as Error); } }; setTimeout(go, 0); }
  /** Полоса 0: проверка пути и забеги, полоса 1: строитель. */
  run<J extends Job>(job: J, onProgress?: (p: Progress) => void): Task<Result<J>> {
    const id = ++this.n, lane = job.kind === 'build' ? 1 : 0, self = this; const done = new Promise<unknown>((ok, no) => { const q: Entry = { ok, no, p: onProgress, lane, job }; this.wait.set(id, q); const w = this.lane(lane); if (w) { try { w.postMessage({ id, job }); } catch { this.fallback(); } } else this.local(id, q); }) as Promise<Result<J>>;
    return { done, cancel() { if (self.wait.delete(id)) self.lanes[lane]?.postMessage({ id, cancel: true }); }, get alive() { return self.wait.has(id); } };
  }
  stop() { for (const w of this.lanes) w?.terminate(); this.lanes = [null, null]; this.wait.clear(); }
}
