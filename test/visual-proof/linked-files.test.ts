// visual-proof reads, in its own unsandboxed process, files a revision's code could have written: the data
// clone's state (the scan and a scene's CLI steps run the revision's CLI), and each take's log.json and raw
// frames (a take's server is the revision's code). A process left running could swap one for a symlink, and
// readFileSync would follow it: compose would put the linked image into the GIF and the contact sheet (#241).
// Now each such read refuses anything but a regular file reached through real folders, checked on the fd it
// reads from, and the run stops as privacy before a byte is read through the link.
import { execFileSync } from 'node:child_process';
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { encodePng } from '../render/png.js';
import { compose, copyStills } from '../../.claude/skills/visual-proof/scripts/compose.js';
import { copyState, snapshotSessions, stateDigest } from '../../.claude/skills/visual-proof/scripts/prepare.js';
import { compareTakes, readRegular, Stop } from '../../.claude/skills/visual-proof/scripts/rules.js';
import type { TakeLog } from '../../.claude/skills/visual-proof/scripts/scene.js';
import { realTempDir } from '../fixtures/tmp.js';

const png = (r: number) => encodePng(4, 3, new Uint8Array(4 * 3 * 4).map((_, i) => (i % 4 === 3 ? 255 : r)));
const log = (frames: number): TakeLog => ({
  scene: 's', width: 4, height: 3, reducedMotion: true, frames: Array.from({ length: frames }, (_, k) => ({ k, ts: 1000 + 50 * k, frame: 0, boxes: {}, probes: {}, heading: null })),
  stills: [{ name: 'end', k: frames - 1 }], texts: [], served: [], assets: [], events: '', notes: [], errors: [], ticks: [],
});
function take(dir: string, frames = 2): string {
  mkdirSync(join(dir, 'raw'), { recursive: true });
  for (let k = 0; k < frames; k++) writeFileSync(join(dir, 'raw', `${String(k).padStart(4, '0')}.png`), png(10));
  writeFileSync(join(dir, 'log.json'), JSON.stringify(log(frames)));
  return dir;
}
/** A file outside the scratch tree, as a swapped-in link would point to: private bytes the run must never read. */
function outside(text: string | Buffer): string {
  const f = join(realTempDir('commet-vp-outside-'), 'private');
  writeFileSync(f, text);
  return f;
}
const stopOf = async (f: () => unknown): Promise<Stop> => {
  try { await f(); } catch (e) { if (e instanceof Stop) return e; throw e; }
  throw new Error('it read through the link');
};

describe('readRegular (#241)', () => {
  it('reads a regular file under real folders', () => {
    const root = realTempDir('commet-vp-read-');
    mkdirSync(join(root, 'a'));
    writeFileSync(join(root, 'a', 'f.json'), '{}');
    expect(readRegular(root, join(root, 'a', 'f.json'), 'a file').toString()).toBe('{}');
  });
  it('refuses a symlink, a file under a linked folder, and a FIFO, without reading (or waiting on) any of them', async () => {
    const root = realTempDir('commet-vp-read-');
    symlinkSync(outside('secret'), join(root, 'link.json'));
    const away = realTempDir('commet-vp-away-');
    writeFileSync(join(away, 'f.json'), 'secret');
    symlinkSync(away, join(root, 'dir'));
    execFileSync('mkfifo', [join(root, 'fifo')]);
    for (const [path, why] of [['link.json', 'is a symlink'], ['dir/f.json', 'is under dir, a symlink'], ['fifo', 'is not a regular file']] as const) {
      const stop = await stopOf(() => readRegular(root, join(root, path), 'the thing'));
      expect(stop.code, path).toBe('privacy');
      expect(stop.message, path).toBe(`the thing (${path}) ${why}: a process the revision left could have swapped it in, so nothing was read through it, and nothing was composed or kept from this run`);
    }
  });
});

describe('what the run reads from the data clone (#241)', () => {
  it("refuses a snapshot.json that is a link, instead of counting the linked file's sessions", async () => {
    const state = realTempDir('commet-vp-state-');
    symlinkSync(outside('{"sessions":[1,2,3]}'), join(state, 'snapshot.json'));
    expect((await stopOf(() => snapshotSessions(state))).code).toBe('privacy');
  });
  it('refuses a state folder holding a link, instead of leaving it out of the digest', async () => {
    const state = realTempDir('commet-vp-state-');
    writeFileSync(join(state, 'layout.json'), '{}');
    symlinkSync(outside('secret'), join(state, 'chart.json'));
    expect((await stopOf(() => stateDigest(state))).message).toMatch(/^the state file \(chart\.json\) is a symlink: /);
  });
});

describe("what the run reads from a take's folder (#241)", () => {
  it("refuses a take's log.json or frame that is a link when comparing the takes", async () => {
    const root = realTempDir('commet-vp-takes-');
    const a = take(join(root, 'a')), b = take(join(root, 'b')), d = take(join(root, 'd'));
    // a frame swapped for a link to another PNG
    rmSync(join(d, 'raw', '0001.png'));
    symlinkSync(outside(png(200)), join(d, 'raw', '0001.png'));
    expect((await stopOf(() => compareTakes(a, d))).message).toMatch(/^take d's frame \(raw\/0001\.png\) is a symlink: /);
    // a log swapped for a link to another take's log
    rmSync(join(b, 'log.json'));
    symlinkSync(outside(JSON.stringify(log(2))), join(b, 'log.json'));
    expect((await stopOf(() => compareTakes(a, b))).message).toMatch(/^take b's log \(log\.json\) is a symlink: /);
  });
  it("composes nothing from a still's frame that is a link: no image of the linked file is written", async () => {
    const root = realTempDir('commet-vp-compose-');
    const before = take(join(root, 'before')), after = take(join(root, 'after'));
    rmSync(join(after, 'raw', '0001.png'));
    symlinkSync(outside(png(200)), join(after, 'raw', '0001.png'));
    const out = join(root, 'out');
    mkdirSync(out);
    const stop = await stopOf(() => compose('id', { take: before, log: log(2), caption: 'before' }, { take: after, log: log(2), caption: 'after' }, undefined, out));
    expect(stop.message).toMatch(/^take after's frame \(raw\/0001\.png\) is a symlink: /);
    expect(readdirSync(out)).toEqual([]);
  });
  it("copies a try's stills only as regular files: a still's frame that is a link stops the try, with nothing copied (bar-raiser, PR #423)", async () => {
    const root = realTempDir('commet-vp-try-');
    const t = take(join(root, 'takes', 'after-1'), 3);
    rmSync(join(t, 'raw', '0002.png'));
    symlinkSync(outside(png(200)), join(t, 'raw', '0002.png'));
    const out = join(root, 'out');
    mkdirSync(out);
    const stop = await stopOf(() => copyStills(t, [{ k: 0 }, { k: 2 }], 'id', out, root));
    expect(stop.message).toMatch(/^take after-1's frame \(takes\/after-1\/raw\/0002\.png\) is a symlink: /);
    expect(readdirSync(out)).toEqual([]);
    // a regular still is copied byte for byte
    expect(copyStills(take(join(root, 'takes', 'after-2'), 1), [{ k: 0 }], 'id', out, root)).toEqual([join(out, 'id-still1.png')]);
    expect(readFileSync(join(out, 'id-still1.png'))).toEqual(png(10));
  });
});

describe("copying the data clone's state for the takes (bar-raiser, PR #423: #241's sibling)", () => {
  it("copies only regular files and folders: a link in the state stops the run before anything is read through it", async () => {
    const root = realTempDir('commet-vp-copy-');
    const state = join(root, 'repo', '.git', 'commet');
    mkdirSync(join(state, 'agent-cache'), { recursive: true });
    writeFileSync(join(state, 'layout.json'), '{}');
    writeFileSync(join(state, 'agent-cache', 'x.json'), '{"a":1}');
    copyState(state, join(root, 'state-start'), root);
    expect(readFileSync(join(root, 'state-start', 'agent-cache', 'x.json'), 'utf8')).toBe('{"a":1}');
    symlinkSync(outside('secret'), join(state, 'agent-cache', 'y.json'));
    const stop = await stopOf(() => copyState(state, join(root, 'state-start-2'), root));
    expect(stop.message).toMatch(/^the state file \(repo\/\.git\/commet\/agent-cache\/y\.json\) is a symlink: /);
  });
});

describe('readRegular and hard links (bar-raiser, PR #423)', () => {
  it('refuses a file with another name, which could be a link to a file the sandbox denies', async () => {
    const root = realTempDir('commet-vp-read-');
    writeFileSync(join(root, 'a.png'), 'x');
    linkSync(join(root, 'a.png'), join(root, 'b.png'));
    expect((await stopOf(() => readRegular(root, join(root, 'b.png'), 'the thing'))).message).toMatch(/^the thing \(b\.png\) has another name \(a hard link\): /);
  });
});
