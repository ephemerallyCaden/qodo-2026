// Probe for #110: which transcript shapes leave edits keyed `.sandboxes/<name>/<path>` on this machine.
// Read-only: it runs the scanner's own allowlisted discovery and parser (discoverClaude, parseClaude) over the
// local Claude Code logs with this clone's common dir and registered worktrees, writes nothing, and prints
// aggregate counts only (no path, cwd, prompt or code). The edit hashes are the identity function's output and
// never leave memory.
//
//   npx vite-node test/probes/repro-110-shapes.ts [<main checkout>]
import { execFileSync } from 'node:child_process';
import console from 'node:console';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { discoverClaude, parseClaude } from '../../src/attrib/parsers/claude.js';

const repo = realpathSync(process.argv[2] ?? process.cwd());
const git = (args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 });
const commonDir = realpathSync(git(['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
const main = dirname(commonDir);
const live = git(['worktree', 'list', '--porcelain']).split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
const known = new Set(git(['-C', main, 'ls-tree', '-r', '--name-only', 'HEAD']).split('\n').filter(Boolean));
const projects = join(process.env['CLAUDE_CONFIG_DIR'] ?? join(homedir(), '.claude'), 'projects');
const sandboxes = `${main}/.sandboxes/`;

const d = await discoverClaude(projects, commonDir, live);
/** shape → { transcripts, pairs (transcript × unregistered worktree name), events } */
const shapes = new Map<string, { transcripts: number; pairs: number; events: number }>();
let correctOwn = 0;
for (const t of d.transcripts) {
  const ing = await parseClaude({ ...d, transcripts: [t] }, known, (l) => l);
  const keyed = ing.events.filter((e) => e.path.startsWith('.sandboxes/'));
  // Head cwd inside a removed worktree and an edit landing as a repo path: the path that already works.
  if (t.cwd.startsWith(sandboxes) && !existsSync(t.cwd) && ing.events.some((e) => !e.path.startsWith('.sandboxes/'))) correctOwn++;
  if (keyed.length === 0) continue;
  const names = new Set(keyed.map((e) => e.path.split('/')[1]!));
  const unregistered = [...names].filter((n) => !live.includes(`${main}/.sandboxes/${n}`));
  if (unregistered.length === 0) continue;
  let cwd: string;
  if (t.foreign) cwd = 'foreign (outside the repo)';
  else if (t.cwd === main) cwd = 'main checkout';
  else if (t.cwd.startsWith(sandboxes)) {
    const rest = t.cwd.slice(sandboxes.length);
    const own = rest.split('/')[0]!;
    const where = rest.includes('/') ? 'subfolder of' : 'root of';
    const same = names.has(own) ? 'the edited worktree' : 'another worktree';
    cwd = `${where} ${same}, ${existsSync(t.cwd) ? 'exists' : 'missing'}${live.includes(`${main}/.sandboxes/${own}`) ? ', registered' : ', unregistered'}`;
  } else if (t.cwd.startsWith(`${main}/`)) cwd = `other folder in the main checkout, ${existsSync(t.cwd) ? 'exists' : 'missing'}`;
  else cwd = 'other (a live root alias)';
  // Whether a later record's cwd is inside an edited worktree (the session cd'd in) or none is (it wrote by
  // absolute path). A substring test on the cwd key only; nothing of the record is kept.
  const text = readFileSync(t.file, 'utf8');
  const cdIn = unregistered.some((n) => text.includes(`"cwd":${JSON.stringify(`${sandboxes}${n}`).slice(0, -1)}`));
  const shape = `${t.subagent ? 'subagent' : 'main'} transcript, head cwd = ${cwd}; ${cdIn ? 'a later cwd is inside the edited worktree' : 'no record cwd inside the edited worktree'}`;
  const s = shapes.get(shape) ?? { transcripts: 0, pairs: 0, events: 0 };
  s.transcripts++;
  s.pairs += unregistered.length;
  s.events += keyed.filter((e) => unregistered.includes(e.path.split('/')[1]!)).length;
  shapes.set(shape, s);
}
console.log(`transcripts placed: ${d.transcripts.length}; registered worktrees: ${live.length}`);
console.log(`head cwd is a removed worktree and its edits land as repo paths (the working path): ${correctOwn} transcripts`);
console.log('edits keyed .sandboxes/<unregistered name>/…, by transcript shape:');
for (const [k, v] of [...shapes].sort((a, b) => b[1].pairs - a[1].pairs)) console.log(`  ${v.transcripts} transcripts, ${v.pairs} (transcript, worktree) pairs, ${v.events} edit events: ${k}`);
