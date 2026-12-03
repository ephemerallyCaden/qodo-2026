import { execFile, spawn } from 'node:child_process';
import { RENAME_LIMIT } from '../core/renames.js';

// Pinned so results never depend on the user's git or diff config (design §5).
const CONFIG = [
  '-c', 'core.quotepath=off', '-c', `diff.renameLimit=${RENAME_LIMIT}`, '-c', 'log.showSignature=false',
  '-c', 'diff.noprefix=false', '-c', 'diff.mnemonicPrefix=false', '-c', 'diff.relative=false',
  '-c', 'diff.indentHeuristic=true', '-c', 'color.ui=false', '-c', 'i18n.logOutputEncoding=UTF-8',
  // The root commit's patch and numstat are needed; submodules diff as a one-line SHA change.
  '-c', 'log.showRoot=true', '-c', 'diff.submodule=short',
  // git grep output is parsed as `<tree>:<full path>\0<match>`.
  '-c', 'grep.lineNumber=false', '-c', 'grep.column=false', '-c', 'grep.fullName=true',
];
export const DIFF_OPTS = [
  '--no-ext-diff', '--no-textconv', '--no-color', '--diff-algorithm=myers', '-M',
  '--src-prefix=a/', '--dst-prefix=b/',
];
export const LOG_OPTS = ['--first-parent', '-m', '--use-mailmap', ...DIFF_OPTS];

/**
 * Runs git and resolves with its stdout. `stream`, when present, hands stdout over chunk by chunk
 * (UTF-8 decoded across chunk boundaries) for output too large to buffer, such as full history.
 * Throwing from `onData`, or aborting `signal`, stops git and rejects with that error.
 */
export type Git = ((args: string[]) => Promise<string>) & {
  stream?: (args: string[], onData: (chunk: string) => void, signal?: AbortSignal) => Promise<void>;
  /**
   * #212: runs git with `input` on stdin and resolves with stdout as raw bytes (`cat-file --batch`, whose
   * sizes count bytes, not UTF-16 units). More than `maxBytes` of output, or aborting `signal`, stops git and rejects.
   */
  bytes?: (args: string[], input: string, maxBytes: number, signal?: AbortSignal) => Promise<Buffer>;
};

/**
 * Every git Commet runs reads only what is on disk (CONSTITUTION principle 1, #353). In a partial clone git would
 * fetch a missing blob from the promisor remote on demand: `GIT_NO_LAZY_FETCH` (git 2.44+) refuses that, and an
 * empty `GIT_ALLOW_PROTOCOL` allows no transport at all, so an older git can't fetch either. The read fails instead,
 * and the scan counts what needed the blob as unread (Rule 1).
 */
const gitEnv = () => ({ ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0',
  GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' });

/** Async runner so independent git queries can run in parallel. */
export function gitRunner(cwd: string): Git {
  const env = gitEnv();
  const run = (args: string[]) => new Promise<string>((resolve, reject) => {
    const child = execFile('git', [...CONFIG, ...args], { cwd, env, encoding: 'utf8', maxBuffer: 1 << 30 },
      (err, stdout) => (err ? reject(err) : resolve(stdout)));
    child.stdin?.end();
  });
  const stream = (args: string[], onData: (chunk: string) => void, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    const child = spawn('git', [...CONFIG, ...args], { cwd, env, stdio: ['ignore', 'pipe', 'ignore'], ...(signal ? { signal } : {}) });
    let failed: unknown;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      if (failed !== undefined) return;
      try {
        onData(chunk);
      } catch (e) {
        failed = e;
        child.kill();
      }
    });
    // An abort rejects with its reason; a failure to start keeps only its code (spawnargs would carry paths).
    child.on('error', (e: NodeJS.ErrnoException) => reject(signal?.aborted
      ? signal.reason : Object.assign(new Error(`git ${args[0] ?? ''} could not start`), { code: e.code })));
    child.on('close', (code) => {
      if (failed !== undefined) reject(failed);
      else if (code === 0) resolve();
      else reject(Object.assign(new Error(`git ${args[0] ?? ''} exited with ${code}`), { code }));
    });
  });
  const bytes = (args: string[], input: string, maxBytes: number, signal?: AbortSignal) => new Promise<Buffer>((resolve, reject) => {
    const child = execFile('git', [...CONFIG, ...args], { cwd, env, encoding: 'buffer', maxBuffer: maxBytes, ...(signal ? { signal } : {}) },
      (err, stdout) => (err ? reject(Object.assign(new Error(`git ${args[0] ?? ''} failed`), { code: (err as { code?: unknown }).code })) : resolve(stdout)));
    child.stdin?.on('error', () => undefined); // git exiting early (a bad object) closes stdin: the callback reports it
    child.stdin?.end(input);
  });
  return Object.assign(run, { stream, bytes });
}

/**
 * Runs git once and resolves with its raw stdout bytes, for a blob that may not be UTF-8 (the agent
 * bridge's send filter refuses those, so it must see them undecoded). Fails past `maxBytes`.
 */
export function gitBytes(cwd: string, args: string[], maxBytes: number): Promise<Buffer> {
  const env = gitEnv();
  return new Promise<Buffer>((resolve, reject) => {
    const child = execFile('git', [...CONFIG, ...args], { cwd, env, encoding: 'buffer', maxBuffer: maxBytes },
      (err, stdout) => (err ? reject(err) : resolve(stdout)));
    child.stdin?.end();
  });
}

export async function tryGit(git: Git, args: string[]): Promise<string | null> {
  try {
    return await git(args);
  } catch {
    return null;
  }
}
