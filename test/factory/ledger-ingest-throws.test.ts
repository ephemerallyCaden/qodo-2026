// #321 (and #439's per-export catch): an export whose ingest throws is never marked done, and the
// sweep goes on. No parsed input makes ingest throw since #324 and #439, so this file makes it throw.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ledger } from '../../factory/ledger.js';
import { ledgerFile, sweepsLog } from '../../factory/repeats.js';
import { assertGuardrails, kinded, World } from './world.js';

const boom = vi.hoisted(() => ({ id: '' }));
vi.mock('../../factory/ledger.js', async (actual) => {
  const real = await actual<typeof import('../../factory/ledger.js')>();
  return { ...real, ingest: (...a: Parameters<typeof real.ingest>) => {
    if (a[2].some((f) => f.id === boom.id)) throw new Error('ingest failed on purpose');
    return real.ingest(...a);
  } };
});

const worlds: World[] = [];
afterEach(() => {
  for (const w of worlds.splice(0)) {
    assertGuardrails(w);
    w.cleanup();
  }
});

describe('an export whose ingest throws (#321, #439)', () => {
  it('is not marked done, is reported partial with its reason, and the sweep goes on with the rest', async () => {
    const w = new World();
    worlds.push(w);
    w.startLedger();
    boom.id = 'bad1';
    w.writeExport('t16-local-r1.json', [kinded('bad1', 'framing')]);
    w.writeExport('t17-local-r1.json', [kinded('ok1', 'framing')]);
    const s = await w.sweep();
    expect(s).toMatchObject({ state: 'ok', exportsPartial: ['t16-local-r1.json'], exports: 1 });
    const l = JSON.parse(readFileSync(ledgerFile(w.config()), 'utf8')) as Ledger;
    expect(l.files['t16-local-r1.json']).toMatchObject({ done: false });
    expect(l.files['t17-local-r1.json']).toMatchObject({ done: true });
    expect(w.readLog(sweepsLog(w.config())).find((e) => e['event'] === 'findings-export-failed'))
      .toMatchObject({ file: 't16-local-r1.json', why: 'ingest failed on purpose', retry: 'next sweep' });
    // Unchanged, it is read again next sweep.
    boom.id = '';
    expect((await w.sweep()).exports).toBe(1);
  });
});
