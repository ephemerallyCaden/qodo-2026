// POST /api/summary's reader (#208 AC 2–4, agent bridge §9): one teammate's window commits, read from local
// git and rendered by r1x, with every refused file left out and counted, and nothing that names a person
// (no commit message, name or email). Over the crew fixture plus a few commits of Ada's that hold every kind
// of refused file. The bridge is a fake that caches by the person's newest window commit, as §3's key does,
// so a summary holds until that person commits again.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SummaryInput, SummaryOutcome } from '../src/core/contract/agent.js';
import { personId } from '../src/core/hash.js';
import type { PersonId, SnapshotV02 } from '../src/core/snapshot/types.js';
import { createBridge } from '../src/agent/bridge.js';
import { writeAgentConfig } from '../src/state/agent.js';
import { SUMMARY_COMMITS } from '../src/core/summary-limits.js';
import { readTeammateSummary, summaryInput, type AskSummary } from '../src/state/teammate-summary.js';
import { agentHome, fakeExec, recording, replay } from './fixtures/agent.js';
import { cli } from './fixtures/cli.js';
import { ADA, buildCrewRepo, CLEO, DEPENDABOT, IDENTITIES, NOVA, type Who } from './fixtures/crew/repo.js';
import { realTempDir } from './fixtures/tmp.js';

const run = promisify(execFile);
const ADA_ID = personId(ADA.email);
const BULLETS = ['Added a `retry` helper in `engine/net.ts` that retries a failed call.', 'Changed the menu copy in the navigation bar to shorter words.'];

/** The fake bridge: records each input and caches by person and newest commit (§3's summary key, window aside). */
function fakeBridge(answer: (i: SummaryInput) => SummaryOutcome = (i) => ({ ok: true, bullets: BULLETS, range: i.range, cached: false, model: 'haiku' })) {
  const asked: SummaryInput[] = [];
  const cache = new Map<string, SummaryOutcome>();
  const ask: AskSummary = async (input) => {
    asked.push(input);
    const key = `${input.person}|${input.newestSha}`;
    const hit = cache.get(key);
    if (hit?.ok) return { ...hit, cached: true };
    const got = answer(input);
    if (got.ok) cache.set(key, got);
    return got;
  };
  return { ask, asked };
}

async function git(dir: string, args: string[], env: Record<string, string> = {}): Promise<string> {
  return (await run('git', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env } })).stdout.trim();
}

let hour = 0;
/** Writes `files` (text or bytes) and commits them as `who`, an hour after the last (fixed dates, after the fixture's). */
async function commitAs(dir: string, who: Who, subject: string, files: Record<string, string | Buffer>): Promise<string> {
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), body);
  }
  const date = new Date(Date.UTC(2026, 9, 20, 10) + 3_600_000 * hour++).toISOString().replace('.000Z', 'Z');
  await git(dir, ['add', '-A']);
  await git(dir, ['commit', '-q', '--allow-empty', '-m', subject], {
    GIT_AUTHOR_NAME: who.name, GIT_AUTHOR_EMAIL: who.email, GIT_AUTHOR_DATE: date, GIT_COMMITTER_NAME: who.name, GIT_COMMITTER_EMAIL: who.email, GIT_COMMITTER_DATE: date,
  });
  return git(dir, ['rev-parse', 'HEAD']);
}

const scan = async (dir: string) => {
  const r = await cli(['scan', '--no-ingest', '--no-root'], dir, { CLAUDE_CONFIG_DIR: join(dir, 'no-logs') });
  if (r.code !== 0) throw new Error(`scan failed: ${r.err}`);
  return git(dir, ['rev-parse', 'HEAD']);
};

const KEY = `AKIA${'Z'.repeat(16)}`;
const SUBJECT = 'SECRET-SUBJECT do not send this commit message';

describe("a teammate's summary input", () => {
  let dir: string;
  let head: string;
  let adaShas: string[];
  beforeAll(async () => {
    dir = (await buildCrewRepo(realTempDir('commet-summary-'))).dir;
    const first = await commitAs(dir, ADA, SUBJECT, {
      'engine/net.ts': 'export function retry() {\n  return 3;\n}\n',
      'package-lock.json': '{"lockfileVersion": 3}\n',
      '.env': 'TOKEN=hunter2\n',
      'engine/keys.ts': `export const key = "${KEY}";\n`,
      'ui/logo.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3, 0, 0, 0xff]),
      'test/golden/out.json': '{"golden": true}\n',
    });
    // A merge of Ada's: its diff is against its first parent, as the window reads it.
    await git(dir, ['checkout', '-q', '-b', 'side']);
    await commitAs(dir, ADA, 'side work', { 'ui/side.ts': 'export const side = 1;\n' });
    await git(dir, ['checkout', '-q', 'main']);
    const env = { GIT_AUTHOR_NAME: ADA.name, GIT_AUTHOR_EMAIL: ADA.email, GIT_AUTHOR_DATE: '2026-11-20T10:00:00Z', GIT_COMMITTER_NAME: ADA.name,
      GIT_COMMITTER_EMAIL: ADA.email, GIT_COMMITTER_DATE: '2026-11-20T10:00:00Z' };
    await git(dir, ['merge', '-q', '--no-ff', '-m', 'merge side', 'side'], env);
    const merge = await git(dir, ['rev-parse', 'HEAD']);
    head = await scan(dir);
    const snap = JSON.parse(readFileSync(join(dir, '.git/commet/snapshot.json'), 'utf8')) as SnapshotV02;
    adaShas = snap.commits.filter((c) => c.author === ADA_ID).sort((a, b) => a.seq - b.seq).map((c) => c.sha);
    expect(adaShas.slice(-2)).toEqual([first, merge]);
  });

  it('is her window commits, oldest first, with each refused file left out and counted, never named', async () => {
    const input = await summaryInput(dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error(`refused: ${JSON.stringify(input)}`);
    expect(input).toMatchObject({ person: ADA_ID, newestSha: adaShas.at(-1), range: { from: adaShas[0], to: adaShas.at(-1), commits: adaShas.length } });
    const t = input.rendered;
    expect(t).toContain(`### Commit 1 of ${adaShas.length}`);
    expect(t).toContain('=== engine/net.ts\n@@ -0,0 +1,3 @@\n+export function retry() {');
    expect(t).toContain('(a merge: its diff against its first parent)');
    expect(t).toContain('=== ui/side.ts');
    // The lockfile, .env, the key in engine/keys.ts, the binary and the golden: five files, counted.
    expect(t).toContain('[5 more changed files left out: lockfiles, binaries, generated, secret or unreadable files]');
    for (const never of ['package-lock.json', '.env', 'hunter2', 'engine/keys.ts', KEY, 'logo.png', 'test/golden', SUBJECT, 'side work', 'merge side', 'c2: physics']) {
      expect(t, never).not.toContain(never);
    }
    for (const who of IDENTITIES) {
      expect(t, who.email).not.toContain(who.email);
      expect(t, who.name).not.toContain(who.name);
    }
    expect(t).not.toContain(dir);
  });

  it('answers the checked bullets and the range it covers, and passes refusals through plainly', async () => {
    const { ask, asked } = fakeBridge();
    const got = await readTeammateSummary(dir, { person: ADA_ID, at: head }, ask);
    expect(got).toEqual({ ok: true, bullets: BULLETS, range: { from: adaShas[0], to: adaShas.at(-1), commits: adaShas.length }, cached: false });
    expect(asked).toHaveLength(1);
    const failing = fakeBridge(() => ({ ok: false, reason: 'cap-reached' }));
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: head }, failing.ask)).toEqual({ ok: false, error: 'unavailable', reason: 'cap-reached' });
    const invented = fakeBridge((i) => ({ ok: true, bullets: ['Rewrote lib/ghost.ts to call the payments service directly.'], range: i.range, cached: false, model: 'haiku' }));
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: head }, invented.ask)).toEqual({ ok: false, error: 'unavailable', reason: 'invalid-output' });
  });

  it("refuses you, a bot, a stranger and another head before asking the agent", async () => {
    const { ask, asked } = fakeBridge();
    const refuse = async (person: PersonId, at = head) => readTeammateSummary(dir, { person, at }, ask);
    expect(await refuse(personId(NOVA.email))).toEqual({ ok: false, error: 'not-found' });
    expect(await refuse(personId(DEPENDABOT.email))).toEqual({ ok: false, error: 'not-found' });
    expect(await refuse(personId('nobody@crew.test'))).toEqual({ ok: false, error: 'not-found' });
    expect(await refuse(ADA_ID, 'f'.repeat(40))).toEqual({ ok: false, error: 'unknown-head', head });
    expect(asked).toEqual([]);
  });

  it('sends the agent none of it through the real bridge (the canary key, .env, names, emails, messages, paths), then answers from its cache (§9, §3)', async () => {
    const ok = replay(recording('summary-ok'));
    const cli = JSON.parse(ok.stdout) as Record<string, unknown>;
    const answer = { ...ok, stdout: JSON.stringify({ ...cli, structured_output: { bullets: BULLETS } }) };
    const { dir: state, home, cli: bin } = agentHome();
    await writeAgentConfig(state, 'granted');
    const fake = fakeExec([answer]);
    const bridge = createBridge({ exec: fake.exec, env: { PATH: '/nonexistent', HOME: home, COMMET_AGENT_CLI: bin }, home, today: () => '2026-12-02' });
    const got = await readTeammateSummary(dir, { person: ADA_ID, at: head }, (input) => bridge.teammateSummary(state, input));
    expect(got).toMatchObject({ ok: true, bullets: BULLETS, cached: false });
    // the bridge's own cache: asked again before she commits, nothing runs
    const runs = fake.calls.length;
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: head }, (input) => bridge.teammateSummary(state, input))).toMatchObject({ ok: true, cached: true });
    expect(fake.calls.length).toBe(runs);
    const sent = fake.calls.filter((c) => c.opts.input !== undefined).map((c) => `${c.args.join('\n')}\n${c.opts.input}`).join('\n');
    expect(sent).toContain('=== engine/net.ts');
    for (const never of ['hunter2', KEY, '.env', 'package-lock.json', 'logo.png', SUBJECT, 'merge side', dir, home]) expect(sent, never).not.toContain(never);
    for (const who of IDENTITIES) {
      expect(sent, who.email).not.toContain(who.email);
      expect(sent, who.name).not.toContain(who.name);
    }
  });

  it('is cached until she commits again, and only her own commits move it (AC 4)', async () => {
    const { ask, asked } = fakeBridge();
    const at = await scan(dir);
    expect(await readTeammateSummary(dir, { person: ADA_ID, at }, ask)).toMatchObject({ ok: true, cached: false });
    expect(await readTeammateSummary(dir, { person: ADA_ID, at }, ask)).toMatchObject({ ok: true, cached: true });
    // Cleo commits: a new head, but Ada's newest commit, so her summary's key, is the same.
    const cleoHead = await (async () => { await commitAs(dir, CLEO, 'cleo again', { 'ui/nav.ts': 'export const nav = 2;\n' }); return scan(dir); })();
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: cleoHead }, ask)).toMatchObject({ ok: true, cached: true });
    // Ada commits: a new key, so a new summary.
    await commitAs(dir, ADA, 'ada again', { 'engine/net.ts': 'export function retry() {\n  return 4;\n}\n' });
    const adaHead = await scan(dir);
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: adaHead }, ask)).toMatchObject({ ok: true, cached: false });
    expect(asked.map((i) => i.newestSha)).toEqual([adaShas.at(-1), adaShas.at(-1), adaShas.at(-1), adaHead]);
  });
});

describe('a teammate with nothing sendable, or many commits', () => {
  const FAY: Who = { name: 'Fay Orlov', email: 'fay@crew.test' };
  let dir: string;
  let head: string;
  beforeAll(async () => {
    dir = (await buildCrewRepo(realTempDir('commet-summary-'))).dir;
    await commitAs(dir, FAY, 'env only', { '.env.local': 'A=1\n', 'yarn.lock': '# lock\n' });
    for (let i = 0; i < SUMMARY_COMMITS + 2; i++) await commitAs(dir, CLEO, `empty ${i}`, {});
    await commitAs(dir, CLEO, 'last', { 'ui/nav.ts': 'export const nav = 3;\n' });
    head = await scan(dir);
  });

  it('refuses one whose every file is refused, with the reason, without asking the agent', async () => {
    const { ask, asked } = fakeBridge();
    expect(await readTeammateSummary(dir, { person: personId(FAY.email), at: head }, ask)).toEqual({ ok: false, error: 'not-sendable', why: 'secret' });
    expect(asked).toEqual([]);
  });

  it(`reads only the newest ${SUMMARY_COMMITS} commits and counts the older ones`, async () => {
    const input = await summaryInput(dir, { person: personId(CLEO.email), at: head });
    if ('ok' in input) throw new Error('refused');
    expect(input.range.commits).toBe(SUMMARY_COMMITS);
    expect(input.rendered).toMatch(/\[\d+ older commits not shown\]/);
    expect(input.rendered).toContain('=== ui/nav.ts');
  });
});

describe('PR #286 round 1 (Qodo): what a commit\'s diff may never send', () => {
  const TARGET = '/Users/someone/private/target-file';
  let dir: string;
  let head: string;
  let shas: string[];
  beforeAll(async () => {
    dir = (await buildCrewRepo(realTempDir('commet-summary-'))).dir;
    shas = [];
    // a symlink to an absolute path, and a submodule (a gitlink), beside a plain file
    await git(dir, ['update-index', '--add', '--cacheinfo', `160000,${'d'.repeat(40)},vendor-sub`]);
    const { symlinkSync } = await import('node:fs');
    symlinkSync(TARGET, join(dir, 'engine/link'));
    shas.push(await commitAs(dir, ADA, 'links', { 'engine/plain.ts': 'export const plain = 1;\n' }));
    // a rename out of test/golden/, edited a little
    const golden = (last: number) => [...Array.from({ length: 20 }, (_, i) => `"secret-golden-${i}": ${i},`), `"last": ${last}`].join('\n') + '\n';
    await commitAs(dir, ADA, 'golden in', { 'test/golden/snap.json': golden(1) });
    await git(dir, ['mv', 'test/golden/snap.json', 'docs/snap.json']);
    shas.push(await commitAs(dir, ADA, 'golden out', { 'docs/snap.json': golden(2) })); // a rename git pairs (20 of 21 lines the same)
    // a commit past DIFF_LIMITS (20,000 lines): its big file is cut, and a binary after it is never read
    const big = Array.from({ length: 25_000 }, (_, i) => `export const v${i} = ${i};`).join('\n') + '\n';
    shas.push(await commitAs(dir, ADA, 'huge', { 'engine/aa-big.ts': big, 'engine/zz-late.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 0, 0xff]) }));
    head = await scan(dir);
  });

  it('refuses a symlink and a submodule by git file mode: no target path, counted (aa70d506)', async () => {
    const input = await summaryInput(dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error('refused');
    expect(input.rendered).toContain('=== engine/plain.ts');
    for (const never of [TARGET, 'engine/link', 'vendor-sub', 'd'.repeat(40)]) expect(input.rendered, never).not.toContain(never);
  });

  it("applies the exclusions to a rename's old path: nothing that came out of test/golden/ is sent (22e2b1d6)", async () => {
    const input = await summaryInput(dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error('refused');
    expect(input.rendered).not.toContain('secret-golden');
    expect(input.rendered).not.toContain('docs/snap.json');
    expect(input.rendered).not.toContain('test/golden');
  });

  it('marks the last file read before a cut partial, and never names a file past it (c5f717db, f010ea05)', async () => {
    const input = await summaryInput(dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error('refused');
    expect(input.rendered).toContain('=== engine/aa-big.ts');
    expect(input.rendered).toContain("[... the rest of this file's diff was not read: the commit's diff is too large]");
    expect(input.rendered).not.toContain('zz-late');
  });
});

describe('PR #286 round 2 (Qodo)', () => {
  const KEYNAME = `engine/AKIA${'K'.repeat(16)}.ts`;
  const BAD = ['engine/tab\there.ts', 'engine/new\nline.ts', 'engine/ctl\u0001x.ts', 'engine/bidi\u202ex.ts', KEYNAME];
  let dir: string;
  let head: string;
  beforeAll(async () => {
    dir = (await buildCrewRepo(realTempDir('commet-summary-'))).dir;
    await commitAs(dir, ADA, 'odd names', Object.fromEntries([...BAD, 'engine/fine.ts'].map((p) => [p, 'export const x = 1;\n'])));
    head = await scan(dir);
  });

  it("never names a path with a control or format character, or a secret's shape; counts it (0901c2ab)", async () => {
    const input = await summaryInput(dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error('refused');
    expect(input.rendered).toContain('=== engine/fine.ts');
    for (const bad of ['tab', 'line.ts', 'ctl', 'bidi', 'AKIA', '\t', '\u0001', '\u202e']) expect(input.rendered, JSON.stringify(bad)).not.toContain(bad);
    expect(input.rendered).toMatch(/\[5 more changed files left out/);
    // no line of the input is anything but what the renderer wrote: a forged "=== " line can't appear
    const lines = input.rendered.split('\n');
    for (const h of lines.filter((l) => l.startsWith('=== '))) expect(lines.some((l) => l.startsWith(`- ${h.slice(4)} (`)), h).toBe(true);
  });
  it("passes the bridge's own refusal through with its reason (7de38808)", async () => {
    for (const why of ['too-large', 'secret', 'excluded'] as const) {
      const bridge = fakeBridge(() => ({ ok: false, reason: 'not-sendable', detail: why }));
      expect(await readTeammateSummary(dir, { person: ADA_ID, at: head }, bridge.ask), why).toEqual({ ok: false, error: 'not-sendable', why });
    }
    const odd = fakeBridge(() => ({ ok: false, reason: 'not-sendable', detail: 'something new' }));
    expect(await readTeammateSummary(dir, { person: ADA_ID, at: head }, odd.ask)).toEqual({ ok: false, error: 'not-sendable', why: 'excluded' });
  });

  it('stops reading and waiting once the request is dropped (67cb7dcb)', async () => {
    // the agent never answers; the route's signal aborts: the summary gives up at once
    const abort = new AbortController();
    const hung = readTeammateSummary(dir, { person: ADA_ID, at: head }, () => new Promise(() => {}), abort.signal);
    setTimeout(() => abort.abort(new Error('client went away')), 50);
    await expect(hung).rejects.toThrow('client went away');
    // dropped before it started: no read is taken for an unreadable commit, and the agent is never asked
    const already = new AbortController();
    already.abort(new Error('gone'));
    const bridge = fakeBridge();
    await expect(readTeammateSummary(dir, { person: ADA_ID, at: head }, bridge.ask, already.signal)).rejects.toThrow('gone');
    expect(bridge.asked).toEqual([]);
  });
});

describe("a summary with a commit git can't read at all", () => {
  it("leaves that commit's files out and counted, whether or not it's a merge, and still summarises the rest (11a4767f)", async () => {
    const repo = await buildCrewRepo(realTempDir('commet-summary-'));
    const head = await scan(repo.dir);
    const c2 = repo.shas[1]!; // Ada's first: engine/core.ts and engine/physics.ts
    rmSync(join(repo.dir, '.git/objects', c2.slice(0, 2), c2.slice(2)));
    const input = await summaryInput(repo.dir, { person: ADA_ID, at: head });
    if ('ok' in input) throw new Error(`refused: ${JSON.stringify(input)}`);
    expect(input.range.commits).toBe(2);
    expect(input.rendered).toContain('### Commit 1 of 2\nFiles changed:\n- (none after filtering)');
    expect(input.rendered).toContain('=== ui/hud.ts'); // c12 still read
    expect(input.rendered).toContain('[2 more changed files left out');
  });
});
