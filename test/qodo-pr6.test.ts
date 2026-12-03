// Qodo PR #6 findings on the Issue #5 fix. Each case scans a tiny repo twice: a control without
// the triggering record (must be human or agent as stated) and the case itself.
import { describe, expect, it, vi } from 'vitest';
import { copyFileSync, existsSync, lutimesSync, mkdirSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { discoverClaude, parseClaude, runsGitCommit } from '../src/attrib/parsers/claude.js';
import { createResult, miniClaude, miniRepo, scanMini, session, type Row } from './fixtures/mini.js';
import { realTempDir } from './fixtures/tmp.js';

const SID = '12121212-1212-4121-8121-121212121212';
const IDLE = '34343434-3434-4343-8343-343434343434';
const DAY = '2026-10-10';
const at = (hhmmss: string) => `${DAY}T${hhmmss}.000Z`;
const LINES = ['export const reviewedLineOne = 4101;', 'export const reviewedLineTwo = reviewedLineOne + 1;'];
const PATH = 'src/reviewed.ts';

/** One self commit of LINES at 10:00 inside an idle session's coverage, plus an earlier root commit. */
const repoWith = (setup?: (dir: string) => void) => miniRepo([
  { id: 'root', at: `${DAY}T08:00:00Z`, path: 'README.md', lines: ['# Mini fixture', 'A root commit before the logs.'] },
  { id: 'target', at: `${DAY}T10:00:00Z`, path: PATH, lines: LINES },
], setup);
/** An idle session in `cwd` covering the target commit; it logs no edit. */
const idle = (cwd: string): Row[] => { const s = session(IDLE, cwd); return [s.user('i1', at('09:00:00')), s.user('i2', at('10:30:00'))]; };
/** Scans the control (without `trigger`) and the case (with it) against fresh copies of one repo. */
async function controlAndCase(build: (dir: string, withTrigger: boolean) => Record<string, Row[]>, setup?: (dir: string) => void) {
  const [a, b] = [repoWith(setup), repoWith(setup)];
  return { control: await scanMini(a, miniClaude(build(a.dir, false))), withCase: await scanMini(b, miniClaude(build(b.dir, true))) };
}

describe('Qodo PR6 #5: one dropped record counts once', () => {
  it('a bashEditDiff record with two unplaceable files gives dropped = 1', async () => {
    const repo = repoWith();
    const s = session(SID, repo.dir);
    const bad = (name: string) => ({ filePath: `${repo.dir}/src/../${name}`, created: true,
      hunks: [{ oldStart: 0, oldLines: 0, newStart: 1, newLines: 2, lines: LINES.map((l) => `+${l}`) }] });
    const rows = [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Bash', { command: 'synthetic edit' }),
      s.result('u3', 'a2', at('09:30:01'), { stdout: '', bashEditDiff: { files: [bad('one.ts'), bad('two.ts')] } }), s.user('u4', at('10:30:00'))];
    const { logs, attr } = await scanMini(repo, miniClaude({ [SID]: rows }));
    expect(logs.dropped).toBe(1);
    expect(attr('target').class).toBe('unknown');
  });
});

describe('#44: a bashEditDiff that says more changed than it carries is a drop, never a silent skip', () => {
  /** A Bash result in `dir` whose bashEditDiff is `bed`; the control has none. */
  const bash = (bed: (dir: string) => object) => controlAndCase((dir, trigger) => {
    const s = session(SID, dir);
    return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Bash', { command: 'synthetic edit' }),
      ...(trigger ? [s.result('u3', 'a2', at('09:30:01'), { stdout: '', bashEditDiff: bed(dir) })] : []), s.user('u4', at('10:30:00'))] };
  });
  const hunk = { oldStart: 0, oldLines: 0, newStart: 1, newLines: 1, lines: ['+unrelated line'] };
  const cases: [string, (dir: string) => object][] = [
    ['moreFiles past the 5 it lists', (dir) => ({ files: [{ filePath: `${dir}/README.md`, hunks: [hunk] }], moreFiles: 3 })],
    ['unavailable', (dir) => ({ files: [{ filePath: `${dir}/README.md`, hunks: [hunk] }], unavailable: true })],
    ['a changed file it lists no hunks for', (dir) => ({ files: [{ filePath: `${dir}/${PATH}` }] })],
    ['a changedFiles path beyond files[]', (dir) => ({ files: [{ filePath: `${dir}/README.md`, hunks: [hunk] }], changedFiles: [`${dir}/README.md`, `${dir}/${PATH}`] })],
  ];
  it.each(cases)('%s: the transcript is partial, so the commit it covers is never human', async (_name, bed) => {
    const { control, withCase } = await bash(bed);
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.dropped).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
  it('counts once with an unplaceable listed file too, and never outputs a changedFiles path (privacy canary)', async () => {
    const canary = 'CANARY-changedFiles-7f3a';
    const { withCase } = await bash((dir) => ({ files: [{ filePath: `${dir}/src/../x.ts`, hunks: [hunk] }], changedFiles: [`${dir}/src/${canary}.ts`] }));
    expect(withCase.logs.dropped).toBe(1);
    expect(JSON.stringify(withCase.snapshot)).not.toContain(canary);
  });
  it('a changedFiles path outside the repo, or one files[] carries, changes nothing', async () => {
    const { withCase } = await bash((dir) => ({ files: [{ filePath: `${dir}/README.md`, hunks: [hunk] }], changedFiles: [`${dir}/README.md`, '/elsewhere/other.ts'] }));
    expect(withCase.logs.dropped).toBe(0);
    expect(withCase.attr('target')).toMatchObject({ class: 'human' });
  });
});

describe('#45: an edit result with no toolUseResult is a drop, never a silent skip', () => {
  /** An Edit (or Write) call in `dir` and its result as `result` builds it; the control logs neither. */
  const edit = (name: string, result: (s: ReturnType<typeof session>) => object, subagent = false, target?: string | null) => {
    const [a, b] = [repoWith(), repoWith()];
    const rows = (dir: string, trigger: boolean): Row[] => {
      const s = session(SID, dir);
      const input = target === null ? {} : { file_path: target ?? join(dir, PATH) };
      return [s.user('u1', at('09:00:00')), ...(trigger ? [s.call('a2', at('09:30:00'), name, input), result(s)] : []),
        s.user('u4', at('10:30:00'))];
    };
    const projects = (dir: string, trigger: boolean) => {
      if (!subagent) return miniClaude({ [IDLE]: idle(dir), [SID]: rows(dir, trigger) });
      // A subagent's own transcript, beside its session's: <session>/subagents/agent-<id>.jsonl.
      const p = miniClaude({ [IDLE]: idle(dir), [SID]: [session(SID, dir).user('u0', at('08:59:00'))] });
      mkdirSync(join(p, '-mini', SID, 'subagents'), { recursive: true });
      writeFileSync(join(p, '-mini', SID, 'subagents', 'agent-a1.jsonl'), `${rows(dir, trigger).map((r) => JSON.stringify(r)).join('\n')}\n`);
      return p;
    };
    return Promise.all([scanMini(a, projects(a.dir, false)), scanMini(b, projects(b.dir, true))]).then(([control, withCase]) => ({ control, withCase }));
  };
  /** A tool_result for `t-a2` with no toolUseResult at all, as 771 subagent results were logged. */
  const bare = (isError?: boolean) => (s: ReturnType<typeof session>) => {
    const r = s.result('u3', 'a2', at('09:30:01'), {}) as Record<string, unknown>;
    delete r['toolUseResult'];
    if (isError !== undefined) r['message'] = { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't-a2', content: 'x', is_error: isError }] };
    return r;
  };
  it.each([['Edit', false], ['Write', false], ['Edit', true]] as const)('%s result without toolUseResult (subagent: %s): the transcript is partial, so the commit is never human',
    async (name, subagent) => {
      const { control, withCase } = await edit(name, bare(), subagent);
      expect(control.attr('target')).toMatchObject({ class: 'human' });
      expect(withCase.logs.dropped).toBe(1);
      expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
    });
  /** One assistant record with an Edit and a Write in parallel, and one user record answering both (#433 r1). */
  const parallel = (entries: (dir: string) => object[], toolUseResult?: (dir: string) => object) => controlAndCase((dir, trigger) => {
    const s = session(SID, dir);
    const answer = { ...s.resultFor('u3', 'e1', { source: 'a2' }, at('09:30:01'), {}), message: { role: 'user', content: entries(dir) } } as Record<string, unknown>;
    if (toolUseResult) answer['toolUseResult'] = toolUseResult(dir);
    else delete answer['toolUseResult'];
    return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('09:00:00')), ...(trigger ? [s.calls('a2', at('09:30:00'), [
      { id: 'e1', name: 'Edit', input: { file_path: join(dir, 'README.md') } }, { id: 'e2', name: 'Write', input: { file_path: join(dir, PATH) } }]), answer] : []),
    s.user('u4', at('10:30:00'))] };
  });
  const entry = (id: string, isError?: boolean) => ({ type: 'tool_result', tool_use_id: id, content: 'ok', ...(isError === undefined ? {} : { is_error: isError }) });

  it('9046c178: one readable toolUseResult in a record answering two edits never masks the other: a drop', async () => {
    const readme = (dir: string) => ({ filePath: join(dir, 'README.md'), structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-# Mini fixture', '+# Mini'] }] });
    const { control, withCase } = await parallel(() => [entry('e1'), entry('e2')], readme);
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.dropped).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });

  it('9046c178: a sibling with is_error never masks a successful edit that has no result: a drop; both failed: none', async () => {
    const one = await parallel(() => [entry('e1', true), entry('e2')]);
    expect(one.withCase.logs.dropped).toBe(1);
    expect(one.withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
    const both = await parallel(() => [entry('e1', true), entry('e2', true)]);
    expect(both.withCase.logs.dropped).toBe(0);
    expect(both.withCase.attr('target')).toMatchObject({ class: 'human' });
  });

  it('72276a1e: an edit outside the repo with no toolUseResult never widens this repo\'s span; one with no path still does', async () => {
    const outside = await edit('Edit', bare(), false, '/elsewhere/CANARY-file-path-91c2.ts');
    expect(outside.withCase.logs.dropped).toBe(0);
    expect(outside.withCase.attr('target')).toMatchObject({ class: 'human' });
    expect(JSON.stringify(outside.withCase.snapshot)).not.toContain('CANARY-file-path-91c2');
    const nowhere = await edit('Edit', bare(), false, null);
    expect(nowhere.withCase.logs.dropped).toBe(1);
  });

  it('4d25ff03: is_error is read as a boolean only: a canary beside it never reaches the snapshot or the logs', async () => {
    const canary = 'CANARY-is-error-5e7d';
    const result = (s: ReturnType<typeof session>) => {
      const r = bare()(s) as Record<string, unknown>;
      r['message'] = { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't-a2', content: canary, is_error: true, error: canary }] };
      return r;
    };
    const { withCase } = await edit('Edit', result);
    expect(withCase.logs.dropped).toBe(0);
    expect(JSON.stringify(withCase.snapshot)).not.toContain(canary);
    expect(JSON.stringify(withCase.logs)).not.toContain(canary);
  });

  it('29cd28b7: once its Edit is answered, later tool results are no longer parsed', async () => {
    const repo = repoWith();
    const s = session(SID, repo.dir);
    const reads = Array.from({ length: 40 }, (_, i) => s.resultFor(`r${i}`, `read-${i}`, { source: `a${i}` }, at('09:40:00'), { type: 'text', file: { content: 'x' } }));
    const found = await discoverClaude(miniClaude({ [SID]: [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Write', { file_path: join(repo.dir, PATH) }),
      s.result('u3', 'a2', at('09:30:01'), createResult(join(repo.dir, PATH), LINES)), ...reads, s.user('u4', at('10:30:00'))] }), `${repo.dir}/.git`, [repo.dir]);
    const parse = vi.spyOn(JSON, 'parse');
    try {
      await parseClaude(found, new Set([PATH]), (l) => l);
      expect(parse.mock.calls.length).toBeLessThan(20);
    } finally {
      parse.mockRestore();
    }
  });

  it('a failed edit (is_error) changed nothing: no drop, with no toolUseResult or a plain error string', async () => {
    const failed = (s: ReturnType<typeof session>) => ({ ...(bare(true)(s)), toolUseResult: 'Error: String to replace not found' });
    for (const result of [bare(true), failed]) {
      const { withCase } = await edit('Edit', result);
      expect(withCase.logs.dropped).toBe(0);
      expect(withCase.attr('target')).toMatchObject({ class: 'human' });
    }
  });
});

describe('Qodo 1edb0735, 5d04f163: an edit call is never human unless its own tool_result carried the edit', () => {
  type S = ReturnType<typeof session>;
  const OVER_CAP = (4 << 20) + 1024;
  const CANARY = 'CANARY-unread-edit-3b9e';
  const target = (dir: string) => ({ file_path: join(dir, PATH) });
  const readmeEdit = (dir: string) => ({ filePath: join(dir, 'README.md'), structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-# Mini fixture', '+# Mini'] }] });
  const readResult = (dir: string) => ({ type: 'text', file: { filePath: join(dir, 'README.md'), content: CANARY, numLines: 1, startLine: 1, totalLines: 1 } });
  /** A tool_result entry for use `id` (undefined: none named). */
  const entry = (id: string | undefined, extra: object = {}) => ({ type: 'tool_result', ...(id === undefined ? {} : { tool_use_id: id }), content: 'ok', ...extra });
  /** A user record holding `entries`, linked to call record `source`, with `toolUseResult` (left out when undefined). */
  const answer = (s: S, uuid: string, source: string | undefined, entries: object[], toolUseResult?: unknown, over: object = {}) => {
    const r = { ...s.resultFor(uuid, '', source === undefined ? {} : { source, parent: source }, at('09:30:01'), {}), message: { role: 'user', content: entries }, ...over } as Record<string, unknown>;
    if (toolUseResult === undefined) delete r['toolUseResult'];
    else r['toolUseResult'] = toolUseResult;
    return r;
  };
  /** An assistant record whose tool uses carry no `id`. */
  const idless = (s: S, uuid: string, uses: { name: string; input: object }[]) => ({ ...s.calls(uuid, at('09:30:00'), []),
    message: { role: 'assistant', model: 'claude-opus-4-1', content: uses.map((u) => ({ type: 'tool_use', ...u })) } });
  const editCall = (s: S, dir: string, name = 'Edit', input: object = target(dir), uuid = 'a2') => s.call(uuid, at('09:30:00'), name, input);
  /** An Edit of README.md (its readable result can't match the commit), and a Read, each in its own record. */
  const readmeCall = (s: S, dir: string, uuid: string) => editCall(s, dir, 'Edit', { file_path: join(dir, 'README.md') }, uuid);
  const readCall = (s: S, dir: string) => s.call('aR', at('09:30:00'), 'Read', { file_path: join(dir, 'README.md') });
  /** Links a result to its call by parentUuid alone, as older logs do. */
  const PARENT_ONLY = { sourceToolAssistantUUID: undefined };
  const pair = (s: S, dir: string) => s.calls('a2', at('09:30:00'), [{ id: 'e1', name: 'Edit', input: target(dir) }, { id: 'r1', name: 'Read', input: { file_path: join(dir, 'README.md') } }]);

  // Every way a tool_result can answer an edit call. `unknown`: the edit wasn't positively read, so the
  // transcript is partial (one drop) and the commit it covers is never human. `human`: read, failed or not ours.
  const cases: [string, 'unknown' | 'human' | 'agent', (s: S, dir: string) => Row[]][] = [
    // One record, many results; mixed edit and non-edit (1edb0735).
    ['an Edit and a Read answered by one record whose toolUseResult is the Read\'s', 'unknown',
      (s, dir) => [pair(s, dir), answer(s, 'u3', 'a2', [entry('e1'), entry('r1')], readResult(dir))]],
    ['an Edit and a Read answered by one record whose toolUseResult is an edit of another file', 'unknown',
      (s, dir) => [pair(s, dir), answer(s, 'u3', 'a2', [entry('e1'), entry('r1')], readmeEdit(dir))]],
    ['an Edit of ours and a Write elsewhere answered by one record whose toolUseResult is the Write\'s', 'unknown', (s, dir) => [
      s.calls('a2', at('09:30:00'), [{ id: 'e1', name: 'Edit', input: target(dir) }, { id: 'e2', name: 'Write', input: { file_path: '/elsewhere/x.ts' } }]),
      answer(s, 'u3', 'a2', [entry('e1'), entry('e2')], createResult('/elsewhere/x.ts', ['elsewhere line one']))]],
    ['an Edit and a failed Write answered by one record with no toolUseResult', 'unknown', (s, dir) => [
      s.calls('a2', at('09:30:00'), [{ id: 'e1', name: 'Edit', input: target(dir) }, { id: 'e2', name: 'Write', input: target(dir) }]),
      answer(s, 'u3', 'a2', [entry('e1'), entry('e2', { is_error: true })])]],
    ['a failed Edit and a Read answered by one record whose toolUseResult is the Read\'s', 'human',
      (s, dir) => [pair(s, dir), answer(s, 'u3', 'a2', [entry('e1', { is_error: true }), entry('r1')], readResult(dir))]],
    // One result, but its toolUseResult carries no edit of ours.
    ['an Edit whose toolUseResult is not an edit', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], readResult(dir))]],
    ['an Edit whose toolUseResult is an edit outside the repo', 'unknown', (s, dir) => [editCall(s, dir),
      answer(s, 'u3', 'a2', [entry('t-a2')], { ...readmeEdit(dir), filePath: '/elsewhere/x.ts' })]],
    ['a NotebookEdit, whose result carries no structuredPatch', 'unknown', (s, dir) => [editCall(s, dir, 'NotebookEdit', { notebook_path: join(dir, PATH) }),
      answer(s, 'u3', 'a2', [entry('t-a2')], { notebook_path: join(dir, PATH), new_source: CANARY, cell_type: 'code', edit_mode: 'replace' })]],
    ['an Edit whose toolUseResult is null', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], null)]],
    // Missing toolUseResult, and what counts as an error result.
    ['a MultiEdit with no toolUseResult', 'unknown', (s, dir) => [editCall(s, dir, 'MultiEdit'), answer(s, 'u3', 'a2', [entry('t-a2')])]],
    ['a Write with is_error false and no toolUseResult', 'unknown', (s, dir) => [editCall(s, dir, 'Write'), answer(s, 'u3', 'a2', [entry('t-a2', { is_error: false })])]],
    ['an Edit with is_error "true" (not a boolean) and no toolUseResult', 'unknown',
      (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2', { is_error: 'true' })])]],
    ['an Edit whose toolUseResult is a plain string with no is_error', 'unknown',
      (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], 'Error: String to replace not found')]],
    ['an Edit with is_error and no toolUseResult', 'human', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2', { is_error: true })])]],
    // Oversized, unparsable or skipped lines (5d04f163), and no result at all.
    ['an Edit answered on an oversized tool_result line with no toolUseResult', 'unknown',
      (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2', { content: 'x'.repeat(OVER_CAP) })])]],
    ['an Edit answered on a cut-off tool_result line', 'unknown', (s, dir) => [editCall(s, dir), JSON.stringify(answer(s, 'u3', 'a2', [entry('t-a2')])).slice(0, -3)]],
    ['an Edit answered on a line cut off before its tool_result', 'unknown', (s, dir) => [editCall(s, dir), JSON.stringify(answer(s, 'u3', 'a2', [entry('t-a2')])).slice(0, 40)]],
    ['an Edit answered by a denied (attachment) record', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], undefined, { type: 'attachment' })]],
    ['an Edit answered by a record that is not a user record', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], undefined, { type: 'system' })]],
    ['an Edit with no result at all', 'unknown', (s, dir) => [editCall(s, dir)]],
    ['an Edit answered readably, then an oversized tool_result line', 'human', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], readmeEdit(dir)),
      answer(s, 'u5', 'a9', [entry('t-a9', { content: 'x'.repeat(OVER_CAP) })])]],
    // Results naming a use id no call we parsed issued.
    ['an Edit, and a result linked to its record naming a use id it never issued', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-zzz')])]],
    ['an Edit, and an unlinked result naming a use id never issued', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', undefined, [entry('t-zzz')])]],
    ['an Edit logged without a use id, answered by a result naming one', 'unknown',
      (s, dir) => [idless(s, 'a2', [{ name: 'Edit', input: target(dir) }]), answer(s, 'u3', 'a2', [entry('t-a2')])]],
    ['two Edits logged without use ids in one record: one answer read, the other with no toolUseResult', 'unknown', (s, dir) => [
      idless(s, 'a2', [{ name: 'Edit', input: { file_path: join(dir, 'README.md') } }, { name: 'Edit', input: target(dir) }]),
      answer(s, 'u3', 'a2', [entry(undefined)], readmeEdit(dir)), answer(s, 'u5', 'a2', [entry(undefined)])]],
    ['two Edits logged without use ids in one record, each answer read', 'human', (s, dir) => [
      idless(s, 'a2', [{ name: 'Edit', input: { file_path: join(dir, 'README.md') } }, { name: 'Edit', input: { file_path: join(dir, 'README.md') } }]),
      answer(s, 'u3', 'a2', [entry(undefined)], readmeEdit(dir)), answer(s, 'u5', 'a2', [entry(undefined)], readmeEdit(dir))]],
    ['no edit pending, and a result naming a use id never issued', 'human', (s) => [answer(s, 'u3', 'a2', [entry('t-zzz')])]],
    // Positively read, or not this repo's.
    ['an Edit whose own result carries it', 'human', (s, dir) => [editCall(s, dir, 'Edit', { file_path: join(dir, 'README.md') }), answer(s, 'u3', 'a2', [entry('t-a2')], readmeEdit(dir))]],
    ['a MultiEdit whose own result carries it', 'human',
      (s, dir) => [editCall(s, dir, 'MultiEdit', { file_path: join(dir, 'README.md') }), answer(s, 'u3', 'a2', [entry('t-a2')], { ...readmeEdit(dir), edits: [] })]],
    ['a Write whose own result carries the commit\'s lines', 'agent', (s, dir) => [editCall(s, dir, 'Write'), answer(s, 'u3', 'a2', [entry('t-a2')], createResult(join(dir, PATH), LINES))]],
    ['an Edit outside the repo with no toolUseResult', 'human', (s, dir) => [editCall(s, dir, 'Edit', { file_path: '/elsewhere/x.ts' }), answer(s, 'u3', 'a2', [entry('t-a2')])]],
    // Claude Code's own parallel shape: each call in its own record, so a non-edit call's id is never seen
    // (the pre-filter skips its record), and older logs link results by parentUuid only (br-444 on #444 r2).
    ['an Edit and a Read in their own records, each answered by its own result carrying it', 'human', (s, dir) => [
      readmeCall(s, dir, 'aE'), readCall(s, dir), answer(s, 'uE', 'aE', [entry('t-aE')], readmeEdit(dir)), answer(s, 'uR', 'aR', [entry('t-aR')], readResult(dir))]],
    ['an Edit and a Read in their own records, the Edit\'s result with no toolUseResult', 'unknown', (s, dir) => [
      editCall(s, dir, 'Edit', target(dir), 'aE'), readCall(s, dir), answer(s, 'uE', 'aE', [entry('t-aE')]), answer(s, 'uR', 'aR', [entry('t-aR')], readResult(dir))]],
    ['P1: the Read\'s is_error result links by parentUuid to the Edit\'s record, the Edit\'s result has no toolUseResult', 'unknown', (s, dir) => [
      editCall(s, dir, 'Edit', target(dir), 'aE'), readCall(s, dir), answer(s, 'uR', 'aE', [entry('t-aR', { is_error: true })], undefined, PARENT_ONLY),
      answer(s, 'uE', 'aE', [entry('t-aE')])]],
    ['P1: the Read\'s is_error result links by parentUuid to the Edit\'s record, the Edit never answered', 'unknown', (s, dir) => [
      editCall(s, dir, 'Edit', target(dir), 'aE'), readCall(s, dir), answer(s, 'uR', 'aE', [entry('t-aR', { is_error: true })], undefined, PARENT_ONLY)]],
    ['a Read\'s result linked by parentUuid to the Edit\'s record never answers the Edit (no needless drop)', 'human', (s, dir) => [
      readmeCall(s, dir, 'aE'), readCall(s, dir), answer(s, 'uR', 'aE', [entry('t-aR')], readResult(dir), PARENT_ONLY), answer(s, 'uE', 'aE', [entry('t-aE')], readmeEdit(dir), PARENT_ONLY)]],
    ['an Edit answered by parentUuid only, its result carrying it', 'human',
      (s, dir) => [readmeCall(s, dir, 'a2'), answer(s, 'u3', 'a2', [entry('t-a2')], readmeEdit(dir), PARENT_ONLY)]],
    ['an Edit answered by parentUuid only, with no toolUseResult', 'unknown', (s, dir) => [editCall(s, dir), answer(s, 'u3', 'a2', [entry('t-a2')], undefined, PARENT_ONLY)]],
    // Only a result that names its call by id proves that call failed (br-444 on #444 r2, r3): a no-id error
    // result may be a sibling's we never parsed, so every edit of ours it could answer counts as changed.
    ['P2: an is_error result with no id, linked to a record with two pending Edits, then one answered with no toolUseResult', 'unknown', (s, dir) => [
      s.calls('a2', at('09:30:00'), [{ id: 'e1', name: 'Edit', input: target(dir) }, { id: 'e2', name: 'Edit', input: { file_path: join(dir, 'README.md') } }]),
      answer(s, 'u3', 'a2', [entry(undefined, { is_error: true })]), answer(s, 'u5', 'a2', [entry('e1')])]],
    ['an is_error result with no id proves nothing, even linked to a record with one pending Edit logged without an id', 'unknown',
      (s, dir) => [idless(s, 'a2', [{ name: 'Edit', input: target(dir) }]), answer(s, 'u3', 'a2', [entry(undefined, { is_error: true })])]],
    ['N1: an Edit and a Read in one record, a no-id is_error result linked to it, then the Edit answered with no toolUseResult', 'unknown',
      (s, dir) => [pair(s, dir), answer(s, 'u3', 'a2', [entry(undefined, { is_error: true })]), answer(s, 'u5', 'a2', [entry('e1')])]],
    ['N1b: an Edit and a Read in one record, a no-id is_error result linked to it, the Edit never answered', 'unknown',
      (s, dir) => [pair(s, dir), answer(s, 'u3', 'a2', [entry(undefined, { is_error: true })])]],
    ['N2: an Edit and a Read in their own records, a no-id is_error result linked by parentUuid to the Edit\'s, then the Edit answered with no toolUseResult', 'unknown', (s, dir) => [
      editCall(s, dir, 'Edit', target(dir), 'aE'), readCall(s, dir), answer(s, 'uR', 'aE', [entry(undefined, { is_error: true })], undefined, PARENT_ONLY),
      answer(s, 'uE', 'aE', [entry('t-aE')])]],
    ['N2b: an Edit and a Read in their own records, a no-id is_error result linked by parentUuid to the Edit\'s, the Edit never answered', 'unknown', (s, dir) => [
      editCall(s, dir, 'Edit', target(dir), 'aE'), readCall(s, dir), answer(s, 'uR', 'aE', [entry(undefined, { is_error: true })], undefined, PARENT_ONLY)]],
    ['N3: one record holding a no-id is_error result and the Edit\'s own, with no toolUseResult', 'unknown', (s, dir) => [
      s.calls('a2', at('09:30:00'), [{ id: 'e1', name: 'Edit', input: target(dir) }]), answer(s, 'u3', 'a2', [entry(undefined, { is_error: true }), entry('e1')])]],
  ];
  it.each(cases)('%s: %s', async (_name, expected, rows) => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('09:00:00')), ...(trigger ? rows(s, dir) : []), s.user('u4', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.dropped).toBe(expected === 'unknown' ? 1 : 0);
    expect(withCase.attr('target')).toMatchObject(expected === 'unknown' ? { class: 'unknown', tier: 'none' } : { class: expected });
    // Nothing is read from a result beyond the allowlisted fields (privacy canary).
    expect(JSON.stringify(withCase.snapshot)).not.toContain(CANARY);
    expect(JSON.stringify(withCase.logs)).not.toContain(CANARY);
  });
});

describe('Qodo PR6 #1: a drop outside the datable records still widens the partial span', () => {
  // The dropped Write result is malformed, so it has no usable timestamp of its own.
  const malformedWrite = (dir: string) => JSON.stringify(session(SID, dir).result('u0', 'a0', at('09:30:01'),
    createResult(join(dir, PATH), LINES))).slice(0, -3);

  it('a dropped record at the very start of a transcript keeps a commit covered by another transcript from being human', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [IDLE]: idle(dir), [SID]: [...(trigger ? [malformedWrite(dir)] : []), s.user('u1', at('11:00:00')), s.user('u2', at('11:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.dropped).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });

  it('a dropped record at the very end of a transcript keeps a later covered commit from being human', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('08:30:00')), s.user('u2', at('08:40:00')), ...(trigger ? [malformedWrite(dir)] : [])] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
});

describe('Qodo PR6 #3: an edit call that can\'t be linked to its result is a drop', () => {
  it('a Write call with no uuid, whose result lands after the commit, keeps the commit from being human', async () => {
    // The commit happens while the Write is in flight; only the call's time puts the edit before it.
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      const callId = trigger ? undefined : 'a2';
      return { [SID]: [s.user('u1', at('09:00:00')), s.call(callId, at('09:59:50'), 'Write', { file_path: join(dir, PATH) }),
        s.result('u3', callId, at('10:00:05'), createResult(join(dir, PATH), LINES)), s.user('u4', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    expect(withCase.logs.dropped).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
});

describe('Qodo PR6 #4: edits above a symlinked cwd', () => {
  const withDocs = (dir: string) => {
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs/keep.md'), '# Docs\nKept so the docs dir exists.\n');
  };
  /** A Write session in `cwd` (a subdirectory) that creates `file`. */
  const writer = (cwd: string, file: string): Row[] => {
    const s = session(SID, cwd);
    return [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Write', { file_path: file }),
      s.result('u3', 'a2', at('09:30:01'), createResult(file, LINES)), s.user('u4', at('10:30:00'))];
  };

  it('a session whose cwd is a subdirectory reached through a symlinked repo root matches edits above the cwd (agent)', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const root = trigger ? join(realTempDir('commet-alias-'), 'repo-link') : dir;
      if (trigger) symlinkSync(dir, root);
      return { [SID]: writer(join(root, 'docs'), join(root, PATH)) };
    }, withDocs);
    expect(control.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    expect(withCase.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    expect(withCase.logs.dropped).toBe(0);
  });

  it('an absolute in-repo edit path outside the cwd that does not relativise is a drop', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => ({ [IDLE]: idle(dir),
      [SID]: writer(join(dir, 'docs'), trigger ? `${dir}/src/../${PATH}` : join(dir, 'docs/other.md')) }), withDocs);
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.dropped).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });

  it('an edit clearly outside the repo (a home dotfile, another repo) stays ignored', async () => {
    const elsewhere = realTempDir('commet-elsewhere-');
    const { withCase } = await controlAndCase((dir) => ({ [IDLE]: idle(dir), [SID]: writer(join(dir, 'docs'), join(elsewhere, '.zshrc')) }), withDocs);
    expect(withCase.logs.dropped).toBe(0);
    expect(withCase.attr('target')).toMatchObject({ class: 'human' });
  });
});

describe('Qodo PR6 #2: an agent git command marks the commits made while it ran', () => {
  it('recognises commit-creating git commands, including -C, -c, chains and bash -c', () => {
    const yes = ['git commit -q -m x', 'cd sub && git commit -qm "wip"', 'git -C ../other commit --amend --no-edit',
      'git -C "dir with space" merge --no-ff topic', 'git -c user.name=x -c commit.gpgsign=false commit -m y',
      'git --no-pager cherry-pick abc1234', 'git revert --no-edit HEAD', 'git am < series.mbox', 'bash -c "git pull --rebase"',
      'git rebase main', '/usr/bin/git commit -m x', 'npm test; git commit -am wip', 'make && git merge -q topic | tail -1'];
    const no = ['git status', 'git log --grep commit', 'git commit-tree HEAD^{tree}', 'git merge-base a b', 'git show HEAD:commit.txt',
      'legit commit', 'gh pr merge 6', 'git diff --stat', 'echo committed'];
    expect(yes.filter((c) => !runsGitCommit(c))).toEqual([]);
    expect(no.filter((c) => runsGitCommit(c))).toEqual([]);
  });

  it('recognises attached and `=` option forms (Qodo PR6 #6)', () => {
    const yes = ['git -C/path/to/repo commit -q', 'git -C"/a b" commit -q', "git -C'/a b' merge topic", 'git -ckey=val commit -m x',
      'git -cuser.name=x commit -m x', 'git -c "user.name=A B" commit -m x', 'git --git-dir=/x/.git --work-tree=/x commit -m y',
      'git --git-dir /x/.git commit -q', 'git --work-tree "/a b" merge topic', 'git --no-pager commit -m z',
      'git --namespace=n --bare cherry-pick abc1234', 'git -P revert HEAD'];
    expect(yes.filter((c) => !runsGitCommit(c))).toEqual([]);
    expect(['git -C/path status', 'git --git-dir=/x/.git log', 'git -ckey=val show commit'].filter((c) => runsGitCommit(c))).toEqual([]);
    // Each token has one parse, so a pathological option run stays fast.
    const t0 = performance.now();
    runsGitCommit(`git ${'-C -C '.repeat(20_000)}x`);
    runsGitCommit(`git ${'--git-dir -C -c --work-tree '.repeat(10_000)}x`);
    runsGitCommit(`git ${'-C/x -ck=v --no-pager '.repeat(10_000)}x`);
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  const heredoc = `cat > ${PATH} <<'EOF'\n${LINES.join('\n')}\nEOF`;
  it('an agent `git commit -q` of heredoc-written files (share 0) is unknown, never human', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      const command = trigger ? `${heredoc} && git add -A && git commit -q -m "feat: reviewed"` : heredoc;
      return { [SID]: [s.user('u1', at('09:00:00')), s.call('a2', at('09:59:50'), 'Bash', { command }),
        s.result('u3', 'a2', at('10:00:02'), { stdout: '', stderr: '', interrupted: false }), s.user('u4', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none', agentLineShareMilli: 0,
      evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
    // The session is linked to the commit and emitted, so the reference resolves.
    const key = withCase.attr('target').sessions[0]!.sessionKey;
    expect(withCase.snapshot.sessions.find((x) => x.key === key)?.commits).toHaveLength(1);
    // A commit outside the command's window is untouched.
    expect(withCase.attr('root').evidence).toEqual([]);
  });

  it('a git command with no logged result marks commits until the file was last written', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('09:00:00')),
        s.call('a2', at('09:59:50'), 'Bash', { command: trigger ? 'git -C . commit -q -m x' : 'git status' })] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
  });
});

describe('Qodo PR6 #7: parallel tool uses in one assistant record', () => {
  it('an Edit result arriving first does not close a parallel quiet git commit\'s window', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [SID]: [s.user('u1', at('09:00:00')),
        s.calls('a2', at('09:59:50'), [{ id: 'e1', name: 'Edit', input: { file_path: join(dir, 'docs/scratch.md') } },
          { id: 'g1', name: 'Bash', input: { command: trigger ? 'git commit -q -m "feat: reviewed"' : 'ls -la' } }]),
        s.resultFor('u3', 'e1', { source: 'a2' }, at('09:59:55'), createResult(join(dir, 'docs/scratch.md'), ['A scratch note the agent wrote.'])),
        s.resultFor('u4', 'g1', { source: 'a2' }, at('10:00:02'), { stdout: '', stderr: '', interrupted: false }),
        s.user('u5', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
  });

  it('an edit result linked only through a sibling result (parentUuid) is timed by its own tool use', async () => {
    // The Write's result is logged after the commit; only the call's time puts the edit before it.
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      return { [SID]: [s.user('u1', at('09:00:00')),
        s.calls('a2', at('09:59:50'), [{ id: 'w1', name: 'Write', input: { file_path: join(dir, PATH) } }, { id: 'b1', name: 'Bash', input: { command: 'ls' } }]),
        s.resultFor('u3', 'b1', { source: 'a2' }, at('09:59:52'), { stdout: '', stderr: '', interrupted: false }),
        s.resultFor('u4', 'w1', trigger ? { parent: 'u3' } : { source: 'a2' }, at('10:00:05'), createResult(join(dir, PATH), LINES)),
        s.user('u5', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    expect(withCase.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
  });
});

describe('Qodo PR8 #6: a failed agent git commit closes its window', () => {
  it('a git commit whose result is a plain error string does not mark a later human commit as agent-run', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dir);
      const failed = [s.call('a2', at('09:00:00'), 'Bash', { command: 'git commit -m "feat: reviewed"' }),
        { ...s.result('u3', 'a2', at('09:00:01'), {}), toolUseResult: 'Error: permission denied' }];
      return { [SID]: [s.user('u1', at('08:55:00')), ...(trigger ? failed : []), s.user('u4', at('09:30:00')), s.user('u5', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human', evidence: [] });
    expect(withCase.attr('target')).toMatchObject({ class: 'human', evidence: [] });
  });
});

describe('Qodo PR8 #2: a transcript that can\'t be read is a blind span', () => {
  const writer = (dir: string): Row[] => {
    const s = session(SID, dir);
    return [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Write', { file_path: join(dir, PATH) }),
      s.result('u3', 'a2', at('09:30:01'), createResult(join(dir, PATH), LINES)), s.user('u4', at('10:30:00'))];
  };

  it('a symlinked transcript keeps a commit covered by another transcript from being human', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const rows = { [IDLE]: idle(dir) };
      if (!trigger) return rows;
      // Planted after the projects dir exists: a transcript reached through a symlink is never read.
      const real = join(realTempDir('commet-linked-log-'), 'real.jsonl');
      writeFileSync(real, writer(dir).map((r) => JSON.stringify(r)).join('\n') + '\n');
      return { ...rows, [`link:${real}`]: [] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.unavailable).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });

  it.skipIf(process.getuid?.() === 0)('a transcript that fails to read is counted as unavailable', async () => {
    const { withCase } = await controlAndCase((dir) => ({ [IDLE]: idle(dir), [`mode000:${SID}`]: writer(dir) }));
    expect(withCase.logs.unavailable).toBe(1);
  });
});

describe('Qodo PR8 #7: sessions started outside the repo', () => {
  const writer = (cwd: string, file: string, extra: Row[] = []): Row[] => {
    const s = session(SID, cwd);
    return [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Write', { file_path: file }),
      s.result('u3', 'a2', at('09:30:01'), createResult(file, LINES)), ...extra, s.user('u4', at('10:30:00'))];
  };

  it('a session in a parent directory that edits this repo by absolute path and commits matches as agent', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dirname(dir));
      // A sibling edit under the parent cwd, outside this repo: not ours, so not a drop either.
      const sibling = join(dirname(dir), 'commet-sibling-project', 'notes.md');
      const commit = [s.call('a7', at('09:40:00'), 'Write', { file_path: sibling }), s.result('u8', 'a7', at('09:40:01'), createResult(sibling, ['Sibling notes.'])),
        s.call('a5', at('09:59:50'), 'Bash', { command: `git -C ${dir} commit -q -m reviewed` }),
        s.result('u6', 'a5', at('10:00:02'), { stdout: '', stderr: '', interrupted: false })];
      return trigger ? { [SID]: writer(dirname(dir), join(dir, PATH), commit) } : {};
    });
    expect(control.attr('target').class).toBe('unknown');
    expect(withCase.attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000,
      evidence: [{ kind: 'transcript_match', detail: 'verbatim' }, { kind: 'agent_ran_commit', detail: 'git_command' }] });
    expect(withCase.logs).toMatchObject({ dropped: 0, unattributed: 0 });
  });

  it('a session in an unrelated repo editing an identically named file stays ignored', async () => {
    const other = repoWith();
    const { withCase } = await controlAndCase((dir) => ({ [IDLE]: idle(dir), [SID]: writer(other.dir, join(other.dir, PATH)) }));
    expect(withCase.attr('target')).toMatchObject({ class: 'human', agentLineShareMilli: 0 });
    expect(withCase.logs).toMatchObject({ transcripts: 1, dropped: 0, unattributed: 0 });
  });

  it('an outside session whose result naming this repo cannot be parsed is an unattributed blind span', async () => {
    const { control, withCase } = await controlAndCase((dir, trigger) => {
      const s = session(SID, dirname(dir));
      const bad = JSON.stringify(s.result('u3', 'a2', at('09:30:01'), createResult(join(dir, PATH), LINES))).slice(0, -3);
      return { [IDLE]: idle(dir), [SID]: [s.user('u1', at('09:00:00')), ...(trigger ? [bad] : []), s.user('u4', at('10:30:00'))] };
    });
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.unattributed).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
});

describe('Qodo PR8 #3: Windows-shaped cwds and edit paths', () => {
  // Synthetic Windows transcripts on any host: the paths don't exist here, so placement goes by
  // prefix against the worktree roots git reports (forward slashes on Windows).
  const winSession = (cwd: string, file: string): Row[] => {
    const s = session(SID, cwd);
    return [s.user('u1', at('09:00:00')), s.call('a2', at('09:30:00'), 'Write', { file_path: file }),
      s.result('u3', 'a2', at('09:30:01'), createResult(file, LINES)), s.user('u4', at('10:30:00'))];
  };
  const parsed = async (root: string, cwd: string, file: string) => {
    const found = await discoverClaude(miniClaude({ [SID]: winSession(cwd, file) }), `${root}/.git`, [root]);
    return { found, ingest: await parseClaude(found, new Set([PATH, 'lib/y.ts']), (l) => l) };
  };

  it('a drive-letter cwd and edit path (backslashes, different case) match the repo', async () => {
    const { found, ingest } = await parsed('C:/Users/Dev/repo', 'C:\\Users\\Dev\\repo', 'c:\\users\\dev\\REPO\\src\\reviewed.ts');
    expect([found.transcripts.length, found.stats.unattributed]).toEqual([1, 0]);
    expect(ingest.events.map((e) => e.path)).toEqual([PATH]);
    expect(ingest.dropped).toBe(0);
  });

  it('a UNC cwd and edit path match the repo', async () => {
    const { found, ingest } = await parsed('//build/share/repo', '\\\\build\\share\\repo\\sub', '\\\\build\\share\\repo\\lib\\y.ts');
    expect(found.transcripts.length).toBe(1);
    expect(ingest.events.map((e) => e.path)).toEqual(['lib/y.ts']);
  });

  it('#28: an outside session (cwd above the repo) whose edit names the repo in another case is searched and matched to it', async () => {
    const root = 'C:/Users/Dev/repo';
    const found = await discoverClaude(miniClaude({ [SID]: winSession('C:\\Users\\Dev', 'c:\\users\\dev\\REPO\\src\\reviewed.ts') }), `${root}/.git`, [root]);
    // Without self-commit times, discovery searches every outside session itself.
    expect(found.transcripts.map((t) => t.foreign)).toEqual([true]);
    expect((await parseClaude(found, new Set([PATH]), (l) => l)).events.map((e) => e.path)).toEqual([PATH]);
  });

  it('#28: POSIX paths stay case-sensitive: an outside session editing /home/dev/REPO is not this repo\'s', async () => {
    const root = '/home/dev/repo';
    const found = await discoverClaude(miniClaude({ [SID]: winSession('/home/dev', '/home/dev/REPO/src/reviewed.ts') }), `${root}/.git`, [root]);
    expect([found.transcripts.length, found.outside.length, found.stats.unattributed]).toEqual([0, 0, 0]);
  });

  it('a Windows path outside the repo stays outside', async () => {
    const { ingest } = await parsed('C:/Users/Dev/repo', 'C:\\Users\\Dev\\repo', 'C:\\Users\\Dev\\repo-other\\src\\reviewed.ts');
    expect([ingest.events.length, ingest.dropped]).toEqual([0, 0]);
  });
});

describe('Qodo PR8 #7 bound: which outside sessions are searched', () => {
  const day = (d: string, hhmmss: string) => `2026-10-${d}T${hhmmss}.000Z`;
  /** An outside (parent-dir) session on `d` whose result naming the repo is malformed: searching it marks it unattributed. */
  const trap = (dir: string, d: string): Row[] => {
    const s = session(SID, dirname(dir));
    return [s.user('u1', day(d, '09:00:00')),
      JSON.stringify(s.result('u3', 'a2', day(d, '09:30:01'), createResult(join(dir, PATH), LINES))).slice(0, -3), s.user('u4', day(d, '10:30:00'))];
  };

  it('a non-overlapping outside transcript is never read', async () => {
    const [a, b] = [repoWith(), repoWith()];
    const overlapping = await scanMini(a, miniClaude({ [IDLE]: idle(a.dir), [SID]: trap(a.dir, '10') }));
    const later = await scanMini(b, miniClaude({ [IDLE]: idle(b.dir), [SID]: trap(b.dir, '12') }));
    // Control: the overlapping one is searched (and, being undecidable, blinds the commit).
    expect(overlapping.logs.unattributed).toBe(1);
    expect(overlapping.attr('target').class).toBe('unknown');
    // Started two days after every commit: never searched, so the trap is never seen.
    expect(later.logs.unattributed).toBe(0);
    expect(later.attr('target')).toMatchObject({ class: 'human' });
  });

  it('an outside session that ended before a covered commit is still searched while that commit would be human', async () => {
    // Its edit is matched by a commit made the next day, after its span; only the post-match
    // safety net reaches it.
    const repo = repoWith();
    const s = session(SID, dirname(repo.dir));
    const projects = miniClaude({ [IDLE]: idle(repo.dir), [SID]: [s.user('u1', day('09', '09:00:00')),
      s.call('a2', day('09', '09:30:00'), 'Write', { file_path: join(repo.dir, PATH) }),
      s.result('u3', 'a2', day('09', '09:30:01'), createResult(join(repo.dir, PATH), LINES)), s.user('u4', day('09', '09:40:00'))] });
    const ended = new Date('2026-10-09T10:00:00Z');
    utimesSync(join(projects, '-mini', `${SID}.jsonl`), ended, ended);
    const { attr, logs } = await scanMini(repo, projects);
    expect(attr('target')).toMatchObject({ class: 'agent', agentLineShareMilli: 1000 });
    expect(logs.transcripts).toBe(2);
  });
});

describe('Qodo PR10 #6: a symlinked transcript stays a gap', () => {
  it('a commit after the link\'s own mtime is still blind', async () => {
    const [a, b] = [repoWith(), repoWith()];
    const control = await scanMini(a, miniClaude({ [IDLE]: idle(a.dir) }));
    const real = join(realTempDir('commet-linked-log-'), 'real.jsonl');
    writeFileSync(real, '{}\n');
    const projects = miniClaude({ [IDLE]: idle(b.dir), [`link:${real}`]: [] });
    // The link was made before the commit; the file behind it can still grow, so its gap never closes.
    const linked = readdirSync(join(projects, '-mini')).find((f) => f.endsWith('-link.jsonl'))!;
    const made = new Date('2026-10-10T08:30:00Z');
    lutimesSync(join(projects, '-mini', linked), made, made);
    const withCase = await scanMini(b, projects);
    expect(control.attr('target')).toMatchObject({ class: 'human' });
    expect(withCase.logs.unavailable).toBe(1);
    expect(withCase.attr('target')).toMatchObject({ class: 'unknown', tier: 'none' });
  });
});

describe('Qodo PR10 #1 and #4: an outside transcript that can\'t be fully inspected is undecided', () => {
  /** A parent-directory session that writes this repo's file: an outside transcript that edits it. */
  const outsideWriter = (dir: string, padding = 0): Row[] => {
    const s = session(SID, dirname(dir));
    return [s.user('u1', at('09:00:00')), ...Array.from({ length: padding }, (_, i) => s.user(`p${i}`, at('09:10:00'))),
      s.call('a2', at('09:30:00'), 'Write', { file_path: join(dir, PATH) }),
      s.result('u3', 'a2', at('09:30:01'), createResult(join(dir, PATH), LINES)), s.user('u4', at('10:30:00'))];
  };

  it('#4: one refused by readable() when inspected (here swapped for a symlink) is a blind span', async () => {
    const repo = repoWith();
    const projects = miniClaude({ [SID]: outsideWriter(repo.dir) });
    const file = join(projects, '-mini', `${SID}.jsonl`);
    const copy = join(realTempDir('commet-swap-'), 'copy.jsonl');
    copyFileSync(file, copy);
    // Discovery awaits the self-commit times right before inspecting outside sessions.
    const times = { then: (done: (v: number[]) => void) => {
      rmSync(file);
      symlinkSync(copy, file);
      done([Date.parse(`${DAY}T10:00:00Z`)]);
    } } as unknown as Promise<number[]>;
    const found = await discoverClaude(projects, join(repo.dir, '.git'), [repo.dir], undefined, times);
    expect(found.transcripts).toEqual([]);
    expect(found.stats.unattributed).toBe(1);
  });

  it('#1: one larger than the file cap, with nothing found in the part read, is a blind span', async () => {
    const repo = repoWith();
    // ~40 padding records push the Write result past a 4 KiB cap.
    const projects = miniClaude({ [SID]: outsideWriter(repo.dir, 40) });
    const found = await discoverClaude(projects, join(repo.dir, '.git'), [repo.dir], 4096);
    expect(found.transcripts).toEqual([]);
    expect(found.stats.unattributed).toBe(1);
  });
});

describe('Qodo PR10 #5: a foreign session\'s git command must target this repo', () => {
  /** A parent-directory session that edits another file in this repo (so it is foreign) and runs `command`. */
  const foreignCommit = async (command: (dir: string) => string) => {
    const repo = repoWith();
    const s = session(SID, dirname(repo.dir));
    const other = join(repo.dir, 'docs/foreign.md');
    const { attr } = await scanMini(repo, miniClaude({ [IDLE]: idle(repo.dir), [SID]: [s.user('u1', at('09:00:00')),
      s.call('a2', at('09:20:00'), 'Write', { file_path: other }), s.result('u3', 'a2', at('09:20:01'), createResult(other, ['Foreign session notes.'])),
      s.call('a4', at('09:59:50'), 'Bash', { command: command(repo.dir) }),
      s.result('u5', 'a4', at('10:00:02'), { stdout: '', stderr: '', interrupted: false }), s.user('u6', at('10:30:00'))] }));
    return attr('target');
  };

  it('a quiet commit in another directory leaves a concurrent human commit human', async () => {
    expect(await foreignCommit(() => 'cd elsewhere-repo && git commit -q -m "other work"')).toMatchObject({ class: 'human', evidence: [] });
  });

  it('a quiet commit pointed into this repo (cd, -C, --git-dir, GIT_DIR) still marks it (absolute or relative to the cwd)', async () => {
    for (const command of [(d: string) => `cd ${d} && git commit -q -m x`, (d: string) => `git -C ${d.split('/').pop()} commit -q`,
      (d: string) => `git --git-dir=${d}/.git --work-tree=${d} commit -q`, (d: string) => `GIT_DIR=${d}/.git git commit -q`]) {
      expect(await foreignCommit(command)).toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
    }
  });

  it('a commit whose target can\'t be resolved still marks it (conservative)', async () => {
    expect(await foreignCommit(() => 'git -C "$REPO_DIR" commit -q -m x')).toMatchObject({ class: 'unknown' });
  });
  it('a cd into this repo at any command boundary marks it (Qodo local #1)', async () => {
    const forms = [
      (d: string) => `echo start\ncd ${d}\ngit commit -q -m x`,
      (d: string) => `bash -c 'cd ${d} && git commit -q -m x'`,
      (d: string) => `sh -c "cd ${d}; git commit -q -m x"`,
      (d: string) => `false || cd ${d} && git commit -q -m x`,
      (d: string) => `ls | { cd ${d}; git commit -q -m x; }`,
      (d: string) => `(cd ${d} && git commit -q -m x)`,
      (d: string) => `true; pushd ${d} && git commit -q -m x`,
    ];
    for (const command of forms) {
      expect(await foreignCommit(command), command('<repo>')).toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
    }
  });

  it('a quoted directory holding a separator still marks it (Qodo local r2 #1)', async () => {
    // A directory outside whose name holds a `;`, symlinked to this repo, entered with the `;` escaped.
    const linkDir = realTempDir('commet-semi-');
    const linkTo = (d: string) => {
      if (!existsSync(join(linkDir, 'to;repo'))) symlinkSync(d, join(linkDir, 'to;repo'));
      return `${linkDir}/to\\;repo`;
    };
    const forms = [
      (d: string) => `cd ${linkTo(d)} && git commit -q -m x`,
      (d: string) => `mkdir -p '${d}/odd;name' && cd '${d}/odd;name' && git commit -q -m x`,
      (d: string) => `cd "${d}/a|b" && git commit -q -m x`,
      // A quoted shell string holding a separator and a cd or git can't be split safely: conservative.
      (d: string) => `bash -c 'echo go && cd ${d} && git commit -q -m x'`,
    ];
    for (const command of forms) {
      expect(await foreignCommit(command), command('<repo>')).toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
    }
    // A separator inside a commit message doesn't hide where the commit runs (outside here).
    expect(await foreignCommit(() => 'git commit -q -m "fix; tidy | done"')).toMatchObject({ class: 'human', evidence: [] });
  });

  it('a relative target option resolves against the working directory, not the previous option (Qodo local r3 #1)', async () => {
    expect(await foreignCommit((d) => `git --git-dir other/.git --work-tree ${d.split('/').pop()} commit -q -m x`))
      .toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
  });

  it('GIT_DIR/GIT_WORK_TREE exported in an earlier segment still point the commit (Qodo local r3 #2)', async () => {
    expect(await foreignCommit((d) => `export GIT_DIR=${d}/.git GIT_WORK_TREE=${d}; git commit -q -m x`))
      .toMatchObject({ class: 'unknown', evidence: [{ kind: 'agent_ran_commit', detail: 'git_command' }] });
    expect(await foreignCommit(() => 'export GIT_DIR="$X"; git commit -q -m x')).toMatchObject({ class: 'unknown' });
  });

  it('a command substitution or backticks can\'t be followed, so the commit counts (Qodo local r3 #3)', async () => {
    for (const command of [(d: string) => `echo $(cd ${d} && git commit -q -m x)`, (d: string) => `echo \`cd ${d}; git commit -q -m x\``]) {
      expect(await foreignCommit(command), command('<repo>')).toMatchObject({ class: 'unknown' });
    }
  });

  it('a -C target applies only to the git invocation in its own segment (issue #11)', async () => {
    // `git -C <repo> status` doesn't move the later commit, which runs in the outside cwd.
    expect(await foreignCommit((d) => `git -C ${d} status && git commit -q -m x`)).toMatchObject({ class: 'human', evidence: [] });
    // A cd does carry over to later segments.
    expect(await foreignCommit((d) => `cd ${d} && git status && git commit -q -m x`)).toMatchObject({ class: 'unknown' });
    // An unresolvable cd leaves the commit's directory unknown: conservative.
    expect(await foreignCommit(() => 'cd "$WORK" && git commit -q -m x')).toMatchObject({ class: 'unknown' });
  });
});
