// visual-proof: a take reads back every API response and static file the view was given, for the privacy scan
// and the bundle check. One whose bytes couldn't be read back was left out of both without a word; now it
// stops the take as privacy (PR #423 r2: f27692e2's sibling, a capture passed as whole when it wasn't).
import { describe, expect, it } from 'vitest';
import { ReadBack } from '../../.claude/skills/visual-proof/scripts/readback.js';
import { Stop } from '../../.claude/skills/visual-proof/scripts/rules.js';

describe('ReadBack', () => {
  it('keeps every body it could read, and stops as privacy, counting each kind, when one could not be read', async () => {
    const kept: string[] = [], rb = new ReadBack();
    rb.track('response', Promise.resolve('{"ok":true}'), (b) => kept.push(b));
    rb.track('response', Promise.reject(new Error('No resource with given identifier found')), (b: string) => kept.push(b));
    rb.track('file', Promise.reject(new Error('Response body is unavailable')), (b: string) => kept.push(b));
    const stop = await rb.settled();
    expect(kept).toEqual(['{"ok":true}']);
    expect(stop).toBeInstanceOf(Stop);
    expect(stop!.code).toBe('privacy');
    expect(stop!.message).toBe("the view was given 1 API response and 1 static file whose bytes couldn't be read back, so the privacy scan and the bundle check can't cover them; nothing was composed or kept from this run");
  });
  it('passes when every body was read', async () => {
    const rb = new ReadBack();
    rb.track('file', Promise.resolve(Buffer.from('x')), () => {});
    expect(await rb.settled()).toBeNull();
  });
});
