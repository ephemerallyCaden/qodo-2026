// AGENTS.md Rule 12 (#139): every backticked path, glob, npm script and CI job named in a "Checked by:"
// line must exist. A path or glob must name a file in the repo (tracked, or untracked and not ignored);
// `npm run <script>` / `npm test` must be a package.json script; a token next to the word "job" must be
// a job in .github/workflows/*.yml. Code tokens (`-z`, `fs`, `sendable()`, `'\x01'`) aren't targets,
// and a "review" item ("in review, …", "Until then, review only: …") is prose, so it is skipped.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What the targets are checked against. */
export interface RepoFacts { files: ReadonlySet<string>; dirs: ReadonlySet<string>; scripts: ReadonlySet<string>; jobs: ReadonlySet<string> }

export type Target =
  | { kind: 'path'; path: string }
  | { kind: 'glob'; glob: string }
  | { kind: 'script'; name: string }
  | { kind: 'job'; name: string };

/** One target named on a "Checked by:" line, with that line's number (1-based). */
export interface Named { line: number; token: string; target: Target }

/** The top-level job ids of a GitHub Actions workflow: the keys one indent under `jobs:`. */
export function jobNames(yaml: string): string[] {
  const lines = yaml.split('\n');
  const start = lines.findIndex((l) => /^jobs:\s*(#.*)?$/.test(l));
  if (start < 0) return [];
  const names: string[] = [];
  let indent: string | undefined;
  for (const l of lines.slice(start + 1)) {
    if (/^[^\s#]/.test(l)) break; // the next top-level key
    const m = /^(\s+)([A-Za-z_][\w-]*):\s*(#.*)?$/.exec(l);
    if (!m) continue;
    indent ??= m[1];
    if (m[1] === indent) names.push(m[2]!);
  }
  return names;
}

/** The repo at `root`: its files (git's own list, NUL-framed; AGENTS.md Rule 7), their folders, npm scripts and CI jobs. */
export function repoFacts(root: string): RepoFacts {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const listed = out.split('\0');
  if (listed.pop() !== '') throw new Error('git ls-files output is cut off');
  // --cached also lists a tracked file deleted from the work tree: only what is there counts.
  const files = new Set(listed.filter((f) => existsSync(join(root, f))));
  const dirs = new Set<string>();
  for (const f of files) for (let i = f.indexOf('/'); i > 0; i = f.indexOf('/', i + 1)) dirs.add(f.slice(0, i));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
  const workflows = join(root, '.github/workflows');
  const jobs = new Set(readdirSync(workflows).filter((n) => /\.ya?ml$/.test(n)).flatMap((n) => jobNames(readFileSync(join(workflows, n), 'utf8'))));
  return { files, dirs, scripts: new Set(Object.keys(pkg.scripts ?? {})), jobs };
}

/** `a/{b,c}/d` → `a/b/d`, `a/c/d` (nested braces too). */
export function expandBraces(glob: string): string[] {
  const open = glob.indexOf('{');
  if (open < 0) return [glob];
  let depth = 0;
  let close = -1;
  const commas: number[] = [];
  for (let i = open; i < glob.length && close < 0; i++) {
    if (glob[i] === '{') depth++;
    else if (glob[i] === '}' && --depth === 0) close = i;
    else if (glob[i] === ',' && depth === 1) commas.push(i);
  }
  if (close < 0) return [glob];
  const cuts = [open, ...commas, close];
  const head = glob.slice(0, open);
  const tail = glob.slice(close + 1);
  return cuts.slice(1).flatMap((end, i) => expandBraces(head + glob.slice(cuts[i]! + 1, end) + tail));
}

/** A glob (`*`, `**`, `?`) as a regex over repo paths; a match on a folder counts for the files under it. */
export function globRegex(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        i++;
        re += '(?:[^/]*/)*';
      } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}(?:/.*)?$`);
}

const FILE_NAME = /^[\w.-]+\.(?:ts|tsx|js|mjs|cjs|json|ya?ml|md|glsl|css|html|sh|txt|toml)$/;

/**
 * What a backticked token names, or null for a code token. `before` and `after` are the line's text
 * around it, so "the `check` job" names a CI job.
 */
export function classify(token: string, before: string, after: string): Target | null {
  if (/^\s+(?:CI\s+)?jobs?\b/i.test(after) || /\b(?:CI\s+)?jobs?\s+$/i.test(before)) return { kind: 'job', name: token };
  const words = token.split(/\s+/);
  if (words[0] === 'npm') {
    if (words[1] === 'test' || words[1] === 't') return { kind: 'script', name: 'test' };
    if (words[1] === 'run' || words[1] === 'run-script') {
      const name = words.slice(2).find((w) => !w.startsWith('-'));
      return name ? { kind: 'script', name } : null;
    }
    return null; // npm ci, npm install: npm's own commands
  }
  if (words.length > 1 || /[<>$'"`\\()]|:\/\//.test(token) || /^[-/~#]/.test(token)) return null;
  const path = token.replace(/:\d+(?:-\d+)?$/, '').replace(/^\.\//, '');
  if (!path.includes('/') && !FILE_NAME.test(path)) return null;
  return /[*?]/.test(path) || path.includes('{') ? { kind: 'glob', glob: path } : { kind: 'path', path: path.replace(/\/$/, '') };
}

/** A "Checked by:" item that only describes what review looks for. */
const REVIEW_ITEM = /^(?:until [^,]*,\s*)?(?:in\s+)?review\b/i;

/** Every target named on a "**Checked by:**" line of `markdown`, review items skipped. */
export function checkedByTargets(markdown: string): Named[] {
  const named: Named[] = [];
  markdown.split('\n').forEach((text, i) => {
    const at = text.indexOf('**Checked by:**');
    if (at < 0) return;
    const body = text.slice(at + '**Checked by:**'.length);
    // Items are split on `;` and sentence ends, outside backticks (masked, so the offsets still line up).
    const masked = body.replace(/`[^`]*`/g, (s) => '`'.padEnd(s.length - 1, 'x') + '`');
    const starts = [0];
    for (const m of masked.matchAll(/;\s*|(?<=\.)\s+(?=[A-Z])/g)) starts.push(m.index + m[0].length);
    for (const m of body.matchAll(/`([^`]+)`/g)) {
      const itemStart = starts.filter((s) => s <= m.index).at(-1)!;
      if (REVIEW_ITEM.test(body.slice(itemStart).trimStart())) continue;
      const target = classify(m[1]!, body.slice(0, m.index), body.slice(m.index + m[0].length));
      if (target) named.push({ line: i + 1, token: m[1]!, target });
    }
  });
  return named;
}

/** Why a target doesn't exist, or null when it does. */
export function missing(target: Target, repo: RepoFacts): string | null {
  switch (target.kind) {
    case 'script': return repo.scripts.has(target.name) ? null : `no npm script "${target.name}" in package.json`;
    case 'job': return repo.jobs.has(target.name) ? null : `no job "${target.name}" in .github/workflows/*.yml`;
    case 'path': return repo.files.has(target.path) || repo.dirs.has(target.path) ? null : `no file or folder ${target.path}`;
    case 'glob': {
      const none = expandBraces(target.glob).filter((g) => {
        if (!/[*?]/.test(g)) return !repo.files.has(g.replace(/\/$/, '')) && !repo.dirs.has(g.replace(/\/$/, ''));
        const re = globRegex(g);
        return ![...repo.files].some((f) => re.test(f));
      });
      return none.length ? `nothing matches ${none.join(', ')}` : null;
    }
  }
}

/** Every target on a "Checked by:" line of `markdown` that doesn't exist in `repo`, as `line N: \`token\`: why`. */
export function checkedByProblems(markdown: string, repo: RepoFacts): string[] {
  return checkedByTargets(markdown).flatMap(({ line, token, target }) => {
    const why = missing(target, repo);
    return why ? [`line ${line}: \`${token}\`: ${why}`] : [];
  });
}
