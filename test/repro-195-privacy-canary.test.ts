// #195 reproduction: privacy.test.ts 'a hook event keeps no prompt, code, command, cwd or absolute path…'
// checks `!events.includes('a1b2')`, but `'a1b2'` (the payload's raw agent_id) is 4 hex characters, and
// events.jsonl holds 16-hex HMAC line hashes keyed by `.git/commet/key`, 32 random bytes made on the first
// hook event (src/state/key.ts). This payload yields 4 distinct line hashes = 52 four-character windows,
// so 1 − (1 − 16⁻⁴)⁵² ≈ 0.079% of runs fail with no leak at all (measured: 751 of 1,000,000 random keys).
// Every other hex field in the record (eventId, sessionKey, parentSessionKey, repoId, headSha) is fixed
// by the fixture, so the key is the only source of chance.
//
// Here the key is chosen instead of random: the first of sha256('repro-195:<i>') whose hash of the
// payload's code line contains 'a1b2'. The same payload and the same substring check then fail every run.
// The `repro` FAILS ON CURRENT CODE (it.fails keeps the suite green): it is the privacy test's own check,
// which the fix must replace (a canary agent id with non-hex letters, or exact field checks). The plain
// `it` is the control: the raw agent id is in no field, so the failure is a false positive.
// `REPRO_SHOW=1 npx vitest run test/repro-195-privacy-canary.test.ts` runs the repro as a plain test.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { beforeAll, expect, it } from 'vitest';
import { main } from '../src/cli/main.js';
import { lineHasher } from '../src/core/hash.js';
import { normaliseLine } from '../src/core/lines.js';
import { CANARIES } from './fixtures/claude/basic.js';
import { miniRepo } from './fixtures/mini.js';

const repro = process.env['REPRO_SHOW'] === '1' ? it : it.fails;
const AGENT_ID = 'a1b2'; // privacy.test.ts's canary agent id

/** The first deterministic key whose line hash of `line` contains `needle`. */
function keyHashing(line: string, needle: string): { key: Buffer; tries: number } {
  for (let i = 0; ; i++) {
    const key = createHash('sha256').update(`repro-195:${i}`).digest();
    if (lineHasher(new Uint8Array(key))(normaliseLine(line)!).includes(needle)) return { key, tries: i + 1 };
  }
}

let events = '';
beforeAll(async () => {
  const repo = miniRepo([{ id: 'root', at: '2026-10-10T08:00:00Z', path: 'src/hooked.ts', lines: ['export const hookedValue = 1;'] }]);
  // The key the first hook event would have made at random, chosen so one hash holds the canary.
  const state = join(repo.dir, '.git/commet');
  mkdirSync(state, { mode: 0o700 });
  const { key } = keyHashing(CANARIES.code, AGENT_ID);
  writeFileSync(join(state, 'key'), key, { mode: 0o600 });
  const sid = '5a5a5a5a-5a5a-45a5-85a5-5a5a5a5a5a5a';
  const file = join(repo.dir, 'src/hooked.ts');
  // privacy.test.ts's Edit payload, trimmed to what reaches events.jsonl.
  const payload = {
    session_id: sid, transcript_path: `${CANARIES.home}/.claude/projects/-slug/${sid}.jsonl`, cwd: repo.dir,
    hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: 'toolu_01Canary', agent_id: AGENT_ID,
    tool_response: { filePath: file, structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 2,
      lines: [`-${CANARIES.prompt} old line`, `+${CANARIES.code}`, '+export const hookedValue = 2;'] }] },
  };
  const code = await main(['hook', 'event'], { stdout: () => {}, stderr: () => {}, cwd: repo.dir,
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo.dir }, stdin: Readable.from([JSON.stringify(payload)]) });
  expect(code).toBe(0);
  events = readFileSync(join(state, 'events.jsonl'), 'utf8');
});

it('control: the raw agent id is in no field of the record; it only sits inside a line hash', () => {
  const strings: string[] = [];
  for (const line of events.trim().split('\n')) JSON.parse(line, (_k, v: unknown) => (typeof v === 'string' && strings.push(v), v));
  expect(strings).not.toContain(AGENT_ID);
  const holders = strings.filter((s) => s.includes(AGENT_ID));
  expect(holders).toHaveLength(1);
  expect(holders[0]).toMatch(/^[0-9a-f]{16}$/);
  expect(JSON.parse(events.trim()).hunks[0].addedHashes).toContain(holders[0]);
});

repro('privacy.test.ts\'s substring check passes when the agent id was never written (false positive on current test)', () => {
  expect(events.includes(AGENT_ID), `events contains ${AGENT_ID}`).toBe(false);
});
