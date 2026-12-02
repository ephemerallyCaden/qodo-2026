// `commet agent on|off|status` (#202): records the opt-in in a temp repo's .git/commet/agent.json, takes
// the settings only with on/off, and never prints the CLI's path. Nothing here runs an agent.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cli } from './fixtures/cli.js';
import { agentHome } from './fixtures/agent.js';
import { gitIn } from './fixtures/build/basic.js';
import { realTempDir } from './fixtures/tmp.js';

async function repo() {
  const dir = realTempDir('commet-agent-cli-');
  await gitIn(dir)(['init', '-q', '-b', 'main']);
  return dir;
}
const config = (dir: string) => JSON.parse(readFileSync(join(dir, '.git', 'commet', 'agent.json'), 'utf8')) as Record<string, unknown>;

describe('commet agent', () => {
  it('status before, then on with settings, then off keeping them', async () => {
    const dir = await repo();
    const { cli: agentCli, home } = agentHome();
    const before = await cli(['agent', 'status'], dir, {});
    expect(before.code).toBe(0);
    expect(before.out).toMatch(/not turned on yet/);
    expect(before.out).toContain('Never sent: files that look like secrets (.env, keys, credential files), text matching known key formats,');
    expect(before.out).toContain("Everything else in the committed text you choose is sent as is, so don't start an AI mission on a file that holds a password or personal data.");
    const on = await cli(['agent', 'on', '--cap', '12', '--model', 'sonnet', '--cli', agentCli], dir, {});
    expect(on.code).toBe(0);
    expect(on.out).toMatch(/AI features: on/);
    expect(on.out).toMatch(/model: sonnet, daily cap: 12 calls \(12 left today\)/);
    expect(on.out + on.err).not.toContain(home);
    expect(config(dir)).toEqual({ schemaVersion: 'agent.1', consent: 'granted', dailyCap: 12, model: 'sonnet', cli: agentCli });
    const off = await cli(['agent', 'off'], dir, {});
    expect(off.out).toMatch(/AI features: off/);
    expect(config(dir)).toMatchObject({ consent: 'declined', dailyCap: 12, model: 'sonnet', cli: agentCli });
  });

  it('refuses bad options (exit 2) and writes nothing', async () => {
    const dir = await repo();
    const { home } = agentHome();
    const plain = join(home, 'not-exec');
    writeFileSync(plain, '');
    for (const args of [['agent', 'on', '--cap', '0'], ['agent', 'on', '--cap', '501'], ['agent', 'on', '--cap', '2.5'], ['agent', 'on', '--model', 'a b'],
      ['agent', 'on', '--cli', plain], ['agent', 'on', '--cli'], ['agent', 'on', '--what'], ['agent', 'status', '--cap', '3'], ['agent', 'maybe']]) {
      const r = await cli(args, dir, {});
      expect(r.code, args.join(' ')).toBe(2);
      expect(r.err).not.toContain(home);
    }
    expect(() => config(dir)).toThrow();
  });

  it('a damaged agent.json exits 5 and is left as it was; outside a repo exits 4', async () => {
    const dir = await repo();
    await cli(['agent', 'off'], dir, {});
    writeFileSync(join(dir, '.git', 'commet', 'agent.json'), '{bad');
    expect((await cli(['agent', 'status'], dir, {})).code).toBe(5);
    expect((await cli(['agent', 'on'], dir, {})).code).toBe(5);
    expect(readFileSync(join(dir, '.git', 'commet', 'agent.json'), 'utf8')).toBe('{bad');
    expect((await cli(['agent', 'status'], realTempDir('commet-agent-norepo-'), {})).code).toBe(4);
  });
});
