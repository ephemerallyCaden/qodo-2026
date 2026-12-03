// #307 (AGENTS.md Rule 9, Qodo f762743f): one check of what may be sent. The bridge reads a file's bytes
// (`sendable`, src/agent/send.ts) and the core holds its text (`blobRefusal`, src/core/send-rules.ts); both
// must give the same verdict and the same reason for the same file, a valid U+FFFD, a NUL, an over-limit
// file and a secret path included, so no sender can let through what another refuses.
import { describe, expect, it } from 'vitest';
import { sendable } from '../src/agent/send.js';
import { blobRefusal, SEND_LIMITS } from '../src/core/send-rules.js';
import { exclusionOf } from '../src/scan/exclusions.js';

const AKIA = `AKIA${'Q'.repeat(16)}`;
const utf8 = (t: string) => new TextEncoder().encode(t);

/** [what, path, bytes, the one verdict (null: may be sent)] */
const CASES: [string, string, Uint8Array, string | null][] = [
  ['plain text', 'src/a.ts', utf8('export const a = 1;\n'), null],
  ['a valid U+FFFD (it can\'t be told from a byte that wasn\'t UTF-8)', 'src/a.ts', utf8('const s = "�";\n'), 'excluded'],
  ['a NUL byte', 'src/a.ts', Uint8Array.from([0x61, 0, 0x62]), 'excluded'],
  ['bytes that aren\'t UTF-8', 'src/a.ts', Uint8Array.from([0x61, 0xff, 0x62]), 'excluded'],
  ['over the byte limit', 'src/a.ts', utf8('x'.repeat(SEND_LIMITS.bytes + 1)), 'too-large'],
  ['over the byte limit in multibyte text', 'src/a.ts', utf8('é'.repeat(SEND_LIMITS.bytes / 2 + 1)), 'too-large'],
  ['over the line limit', 'src/a.ts', utf8('x\n'.repeat(SEND_LIMITS.lines + 1)), 'too-large'],
  ['at the line limit (a final newline is not a line)', 'src/a.ts', utf8('x\n'.repeat(SEND_LIMITS.lines)), null],
  ['a secret path', '.env', utf8('TOKEN=1\n'), 'secret'],
  ['a key in the file name', `src/${AKIA}.ts`, utf8('x\n'), 'secret'],
  ['secret content', 'src/a.ts', utf8(`const k = "${AKIA}";\n`), 'secret'],
  ['a secret in an oversize file', 'src/a.ts', utf8(`${AKIA}\n${'x'.repeat(SEND_LIMITS.bytes)}`), 'secret'],
  ['a secret beside a NUL', 'src/a.ts', utf8(`${AKIA}\0`), 'secret'],
  ['a scan-excluded path', 'package-lock.json', utf8('{}\n'), 'excluded'],
  ['a name that could forge a line', 'src/a\n.ts', utf8('x\n'), 'excluded'],
  ['an empty file', 'src/a.ts', utf8(''), 'empty'],
  ['an all-blank file', 'src/a.ts', utf8('  \n\t\n'), 'empty'],
];

describe('#307 one verdict on what may be sent, whichever layer asks', () => {
  for (const [what, path, bytes, verdict] of CASES) {
    it(`${what}: ${verdict ?? 'sent'}, by the bridge and the core alike`, () => {
      const bridge = sendable(path, bytes);
      const core = blobRefusal(path, new TextDecoder().decode(bytes), exclusionOf(path) !== null);
      expect(bridge.ok ? null : bridge.why, 'the bridge').toBe(verdict);
      expect(core, 'the core').toBe(verdict);
    });
  }
});
