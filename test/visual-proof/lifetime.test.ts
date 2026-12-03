// visual-proof: a take closes its server whatever happens (Qodo 593417e0, #340). takeMain started the build's
// server, then made the browser context outside the try that closes both, so a context that couldn't be made
// (a bad viewport) left the server listening and the take process alive, and the run waited on it with no
// time limit. Now the server closes even when the context fails, and the run stops a take that runs over its
// limit (as every other child process it starts), saying so.
import { describe, expect, it } from 'vitest';
import { opened } from '../../.claude/skills/visual-proof/scripts/lifetime.js';
import { ended, LIMITS } from '../../.claude/skills/visual-proof/scripts/rules.js';

const closable = (name: string, closed: string[], fail = false) => ({ name, close: async () => { closed.push(name); if (fail) throw new Error(`${name} close failed`); } });

describe('opened', () => {
  it('closes the server when the context cannot be made, and the error comes through', async () => {
    const closed: string[] = [];
    await expect(opened(async () => closable('server', closed), async () => { throw new Error('bad viewport'); }, async () => 'filmed')).rejects.toThrow('bad viewport');
    expect(closed).toEqual(['server']);
  });
  it('closes the context, then the server, after the take, or after it throws, and still the server when the context fails to close', async () => {
    const closed: string[] = [];
    expect(await opened(async () => closable('server', closed), async () => closable('context', closed), async () => 'filmed')).toBe('filmed');
    expect(closed).toEqual(['context', 'server']);
    closed.length = 0;
    await expect(opened(async () => closable('server', closed), async () => closable('context', closed), async () => { throw new Error('scene failed'); })).rejects.toThrow('scene failed');
    expect(closed).toEqual(['context', 'server']);
    closed.length = 0;
    await expect(opened(async () => closable('server', closed), async () => closable('context', closed, true), async () => 'filmed')).rejects.toThrow('context close failed');
    expect(closed).toEqual(['context', 'server']);
  });
});

describe('ended', () => {
  it('says a child that ran over its limit was stopped, and otherwise how it exited', () => {
    const timedOut = Object.assign(new Error('spawnSync node ETIMEDOUT'), { code: 'ETIMEDOUT' });
    expect(ended({ status: null, signal: 'SIGTERM', error: timedOut }, LIMITS.take)).toBe('ran over its 20 min limit and was stopped');
    expect(ended({ status: 3, signal: null }, LIMITS.take)).toBe('exit 3');
    expect(ended({ status: null, signal: 'SIGKILL' }, LIMITS.build)).toBe('exit SIGKILL');
  });
});
