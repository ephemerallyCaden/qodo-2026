// A claimed run's heartbeat (its PID and the time, in its run dir), and how a later tick tells a
// live run from an orphaned one: a run killed mid-poll (#209 → PR #216) left its ticket
// `agent-working` with nobody behind it.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { iso, PRIVATE_FILE } from './log.js';

export const HEARTBEAT = 'heartbeat.json';
/** How often a live run refreshes its heartbeat between commands. */
export const HEARTBEAT_MS = 60_000;
/** Written once the orphan comment is posted, so a ticket is told once even if the relabel fails. */
export const ORPHAN_MARK = 'orphan-reported';

export interface Heartbeat {
  pid: number;
  at: string;
  ms: number;
  /** Set as the run ends; an `agent-working` ticket whose run has ended is orphaned whatever its PID. */
  ended?: boolean;
}

export function writeHeartbeat(dir: string, pid: number, nowMs: number, ended = false): void {
  const hb: Heartbeat = { pid, at: iso(nowMs), ms: nowMs, ...(ended ? { ended } : {}) };
  writeFileSync(join(dir, HEARTBEAT), JSON.stringify(hb) + '\n', PRIVATE_FILE);
}

/** The heartbeat in `dir`, or null if there is none or it doesn't parse. */
export function readHeartbeat(dir: string): Heartbeat | null {
  try {
    const v = JSON.parse(readFileSync(join(dir, HEARTBEAT), 'utf8')) as Partial<Heartbeat>;
    if (!Number.isInteger(v.pid) || (v.pid ?? 0) <= 0 || typeof v.ms !== 'number' || !Number.isFinite(v.ms)) return null;
    return { pid: v.pid!, at: typeof v.at === 'string' ? v.at : iso(v.ms), ms: v.ms, ...(v.ended === true ? { ended: true } : {}) };
  } catch {
    return null;
  }
}

/** The newest run dir for issue `n` (`<stamp>-issue<n>`, which sorts by time), or null. */
export function latestRunDir(stateDir: string, n: number): string | null {
  const runs = join(stateDir, 'runs');
  if (!existsSync(runs)) return null;
  const name = readdirSync(runs).filter((d) => d.endsWith(`-issue${n}`)).sort().at(-1);
  return name ? join(runs, name) : null;
}

export type Liveness = { live: true; pid: number } | { live: false; why: string };

/** Live only with a heartbeat that hasn't ended, from a process that still exists, at most `staleMs` old. */
export function runLiveness(hb: Heartbeat | null, nowMs: number, staleMs: number, alive: (pid: number) => boolean): Liveness {
  if (!hb) return { live: false, why: 'no heartbeat' };
  if (hb.ended) return { live: false, why: 'its run ended without relabelling it' };
  if (!alive(hb.pid)) return { live: false, why: `its process ${hb.pid} is gone` };
  const age = nowMs - hb.ms;
  if (age > staleMs) return { live: false, why: `its heartbeat is ${Math.floor(age / 60_000)} min old` };
  return { live: true, pid: hb.pid };
}

/** `kill(pid, 0)`: EPERM means it exists under another user. */
export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** An unref'd interval, so a heartbeat never keeps the process alive. */
export function every(fn: () => void, ms: number): () => void {
  const t = setInterval(fn, ms);
  t.unref();
  return () => clearInterval(t);
}
