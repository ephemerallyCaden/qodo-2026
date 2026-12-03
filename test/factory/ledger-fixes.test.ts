// Deferred findings-sweep fixes (factory-ledger-fixes): what a local export, a ledger or a read
// can carry into a post, the ledger or a sweep, each pinned by the issue it closes.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { LABELS } from '../../factory/config.js';
import type { Ledger } from '../../factory/ledger.js';
import { ledgerFile } from '../../factory/repeats.js';
import { assertGuardrails, kinded, SLUG, World, type FakeIssue } from './world.js';

const worlds: World[] = [];
const world = () => {
  const w = new World();
  worlds.push(w);
  return w;
};

afterEach(() => {
  for (const w of worlds.splice(0)) {
    assertGuardrails(w);
    w.cleanup();
  }
});

const ledger = (w: World): Ledger => JSON.parse(readFileSync(ledgerFile(w.config()), 'utf8')) as Ledger;
const proposals = (w: World): FakeIssue[] => [...w.issues.values()].filter((i) => i.labels.has(LABELS.proposal));

describe('posts (#386)', () => {
  it('a local export\'s file name reaches a post only as a safe spelling: no backticks, pipes, newlines or mentions', async () => {
    const w = world();
    w.startLedger();
    const name = 't17-local-r1`](https:__evil)|@bob\nx.json';
    w.writeExport(name, [kinded('c1', 'framing', { category: 'Correctness|@carol' })]);
    w.addOwnerPr(3, [kinded('c2', 'framing')]);
    w.addOwnerPr(20, [kinded('c3', 'framing')], { ticket: 16 });
    await w.sweep();
    const body = proposals(w)[0]!.body;
    const row = body.split('\n').find((l) => l.includes('`c1`'))!;
    expect(row).toBe('| 1 | local review (`t17-local-r1___https___evil___bob_x.json`) | `c1` | [framing] Finding c1 | Correctness\\|@\u200bcarol | `src/scan/repo.ts` |');
    expect(body).not.toContain('@bob');
    expect(body).not.toContain('@carol');
    expect(body).not.toContain('](https:__evil)');
  });
});

describe('local exports (#321)', () => {
  it('an export whose ingest fails is not marked done, so the unchanged file is read again next sweep', async () => {
    const w = world();
    w.startLedger();
    // A title that is no string: ingest can't take it.
    w.writeExport('t16-local-r1.json', [kinded('t1', 'framing', { title: { text: 'x' } as unknown as string })]);
    await w.sweep();
    expect(ledger(w).files['t16-local-r1.json']?.done).not.toBe(true);
  });
});
