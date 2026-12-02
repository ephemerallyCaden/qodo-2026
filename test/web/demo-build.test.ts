// The demo build (live-demo L2, L5): `npm run build:demo` either writes a site that passed every check,
// or leaves no site at all. Each test runs the real Vite build into its own temp folder (DEMO_OUT) on a
// dataset it writes (DEMO_DATA).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { build } from 'vite';
import { PINNED_BINARIES } from '../../.claude/skills/visual-proof/scripts/privacy.js';
import { libraryRuns, siteFiles, siteHits, siteOut } from '../../web/demo/site.js';
import { tempDir } from '../fixtures/tmp.js';

const ROOT = join(import.meta.dirname, '../..');
const CONFIG = join(ROOT, 'web/vite.demo.config.ts');
const MINI = join(ROOT, 'test/fixtures/contract');

/** A dataset folder: mini's layout and fog, with `over` replacing or adding files. */
function datasetDir(over: Record<string, string> = {}): string {
  const dir = tempDir('commet-demo-data-');
  const files: Record<string, string> = {
    'layout.json': readFileSync(join(MINI, 'mini.layout.json'), 'utf8'),
    'fog.json': readFileSync(join(MINI, 'mini.fog.json'), 'utf8'),
    'manifest.json': JSON.stringify({ schemaVersion: 'commet-demo.1', routes: { '/api/layout': 'layout.json', '/api/fog': 'fog.json' } }),
    ...over,
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

/** An output folder holding a site from an earlier build. */
function staleSite(): string {
  const out = tempDir('commet-demo-out-');
  mkdirSync(join(out, 'data'));
  writeFileSync(join(out, 'index.html'), '<!doctype html><title>an earlier build</title>');
  return out;
}

const saved = { data: process.env['DEMO_DATA'], out: process.env['DEMO_OUT'] };
afterEach(() => {
  for (const [key, value] of [['DEMO_DATA', saved.data], ['DEMO_OUT', saved.out]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});
const buildDemo = (data: string, out: string) => {
  process.env['DEMO_DATA'] = data;
  process.env['DEMO_OUT'] = out;
  return build({ configFile: CONFIG, logLevel: 'silent' });
};

describe('demo build', () => {
  it('writes a site from a good dataset', async () => {
    const out = staleSite();
    await buildDemo(datasetDir(), out);
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('DEMO: invented data');
    expect(existsSync(join(out, '.nojekyll'))).toBe(true);
    expect(JSON.parse(readFileSync(join(out, 'data/manifest.json'), 'utf8'))).toMatchObject({ routes: { '/api/layout': 'layout.json' } });
    // the reading font, byte for byte the pinned upstream file, with its licence and copyright notice beside it (readable-fonts R7)
    const assets = readdirSync(join(out, 'assets'));
    const woff2 = assets.filter((f) => f.endsWith('.woff2'));
    expect(woff2).toHaveLength(1);
    expect(PINNED_BINARIES.has(createHash('sha256').update(readFileSync(join(out, 'assets', woff2[0]!))).digest('hex'))).toBe(true);
    expect(readFileSync(join(out, 'assets/OpenDyslexic-OFL.txt'), 'utf8')).toContain('with Reserved Font Name OpenDyslexic');
    expect(readFileSync(join(out, 'assets', assets.find((f) => f.endsWith('.css'))!), 'utf8'), 'the stylesheet names it, from this site').toMatch(/url\((?![a-z]+:|\/\/)[^)]*\/assets\/OpenDyslexic-Regular-[\w-]+\.woff2\)/);
  }, 120_000);

  it('refuses a dataset whose answers the view would refuse, and leaves no site (Qodo PR249 cccddd73)', async () => {
    const out = staleSite();
    await expect(buildDemo(datasetDir({ 'layout.json': '{}' }), out)).rejects.toThrow(/layout from the demo data is invalid/);
    expect(existsSync(out) && existsSync(join(out, 'index.html'))).toBe(false);
  }, 120_000);

  it('leaves no earlier site behind when the dataset is broken (Qodo PR249 daf03b1b)', async () => {
    const out = staleSite();
    const data = datasetDir({ 'manifest.json': JSON.stringify({ schemaVersion: 'commet-demo.1', routes: { '/api/layout': 'layout.json', '/api/fog': 'gone.json' } }) });
    await expect(buildDemo(data, out)).rejects.toThrow(/gone\.json is missing/);
    expect(existsSync(out) && existsSync(join(out, 'index.html'))).toBe(false);
  }, 120_000);

  it('removes as its output only a site folder in dist/ or the temp folder, never source (Qodo PR249 31482891)', () => {
    // never the checkout, a folder holding it, home, the root, or a folder of the checkout's own source
    for (const out of [ROOT, dirname(ROOT), homedir(), '/', '..', 'web', 'src', 'test/fixtures', 'web/demo', 'dist', join(ROOT, 'node_modules'), '.git']) {
      expect(() => siteOut(out), out).toThrow(/DEMO_OUT must be/);
    }
    // nor a temp folder holding something other than a site
    const notASite = tempDir('commet-demo-out-');
    writeFileSync(join(notASite, 'notes.txt'), 'mine');
    expect(() => siteOut(notASite)).toThrow(/holds files that aren't a demo site/);
    // the default, a fresh temp folder, an empty one, and an earlier site are fine
    expect(siteOut(undefined)).toBe(join(ROOT, 'dist/demo'));
    expect(siteOut('dist/demo-preview')).toBe(join(ROOT, 'dist/demo-preview'));
    const empty = tempDir('commet-demo-out-');
    expect(siteOut(empty)).toBe(empty);
    expect(siteOut(join(empty, 'site'))).toBe(join(empty, 'site'));
    const site = staleSite();
    expect(siteOut(site)).toBe(site);
  });

  it('refuses an output folder reached through a symlink, or one holding more than build output (Qodo PR249 864cf87e)', () => {
    // an allowed-looking path whose parent is a link to somewhere else: the target is never removed
    const area = tempDir('commet-demo-out-');
    const elsewhere = staleSite();
    writeFileSync(join(elsewhere, 'data', 'someone.txt'), 'not build output');
    symlinkSync(dirname(elsewhere), join(area, 'link'));
    expect(() => siteOut(join(area, 'link', elsewhere.split('/').at(-1)!))).toThrow(/symlink/);
    // a folder that is a link itself
    symlinkSync(elsewhere, join(area, 'direct'));
    expect(() => siteOut(join(area, 'direct'))).toThrow(/symlink|not a file or a link/);
    // a site whose data/ or assets/ hold something a build never writes
    expect(() => siteOut(elsewhere)).toThrow(/aren't a demo site/);
    const nested = staleSite();
    mkdirSync(join(nested, 'assets', 'more'), { recursive: true });
    expect(() => siteOut(nested)).toThrow(/aren't a demo site/);
    // only the reading font's own files: another font or text file there is someone else's
    for (const stray of ['other-font.woff2', 'notes.txt']) {
      const odd = staleSite();
      mkdirSync(join(odd, 'assets'));
      writeFileSync(join(odd, 'assets', stray), '');
      expect(() => siteOut(odd), stray).toThrow(/aren't a demo site/);
    }
    // an earlier build's files are fine
    const built = staleSite();
    mkdirSync(join(built, 'assets'));
    writeFileSync(join(built, 'assets', 'index-Ab12.js'), '');
    writeFileSync(join(built, 'assets', 'index-Cd34.css'), '');
    writeFileSync(join(built, 'assets', 'OpenDyslexic-Regular-lDhYFwX0.woff2'), ''); // the reading font and its licence (readable-fonts R7)
    writeFileSync(join(built, 'assets', 'OpenDyslexic-OFL.txt'), '');
    writeFileSync(join(built, 'data', 'manifest.json'), '{}');
    writeFileSync(join(built, '.nojekyll'), '');
    expect(siteOut(built)).toBe(built);
  });

  it('scans the data as the page reads it: escaped paths and agent-log keys are hits (Qodo PR249 dc9c36d7)', () => {
    const site = tempDir('commet-demo-site-');
    mkdirSync(join(site, 'data'));
    writeFileSync(join(site, 'index.html'), '<!doctype html><title>demo</title>');
    writeFileSync(join(site, 'data', 'beacons.json'), '{"beacons":[{"text":"see \\/Users\\/someone\\/notes"}]}');
    writeFileSync(join(site, 'data', 'crew.json'), JSON.stringify({ members: [], lastPrompt: 'anything' }));
    const hits = siteHits(site);
    expect(hits.filter((h) => h.where.includes('data/beacons.json')).map((h) => h.rule)).toContain('absolute path');
    expect(hits.filter((h) => h.where.includes('data/crew.json')).map((h) => h.rule)).toContain('agent-log field');
    expect(hits.every((h) => !h.excerpt.includes('someone/notes'))).toBe(true); // masked, as every hit
  });

  it('reads each file as its bytes for the scan to hash, and passes the pinned font while an unpinned binary with a path in it fails (readable-fonts R8)', () => {
    const site = tempDir('commet-demo-site-');
    mkdirSync(join(site, 'assets'));
    writeFileSync(join(site, 'index.html'), '<!doctype html><title>demo</title>');
    copyFileSync(join(ROOT, 'web/src/fonts/OpenDyslexic-Regular.woff2'), join(site, 'assets', 'OpenDyslexic-Regular-lDhYFwX0.woff2'));
    const files = siteFiles(site);
    expect(files.map((f) => [f.path, f.bytes instanceof Uint8Array && PINNED_BINARIES.has(createHash('sha256').update(f.bytes).digest('hex'))])).toEqual([['assets/OpenDyslexic-Regular-lDhYFwX0.woff2', true], ['index.html', false]]);
    expect(Buffer.compare(files[0]!.bytes, readFileSync(join(ROOT, 'web/src/fonts/OpenDyslexic-Regular.woff2'))), 'the bytes as on disk').toBe(0);
    expect(siteHits(site)).toEqual([]);
    writeFileSync(join(site, 'assets', 'OpenDyslexic-Regular-Zz99.woff2'), Buffer.concat([Buffer.from([0x77, 0x4f, 0x46, 0x32, 0xff, 0]), Buffer.from(' D:\\Users\\dan\\notes '), Buffer.from([0x80, 1])]));
    expect(siteHits(site).map((h) => `${h.rule} @ ${h.where}`)).toEqual(["absolute path @ the demo build's dist/demo/assets/OpenDyslexic-Regular-Zz99.woff2"]);
  });

  it("holds the data to the token rule with no library exemption: a value that matches three.js's own text is still a hit (Qodo PR249 40218c65)", () => {
    const run = [...libraryRuns()].sort()[0];
    expect(run, 'three.js has token-like runs to exempt in the bundle').toBeDefined();
    const site = tempDir('commet-demo-site-');
    mkdirSync(join(site, 'data'));
    writeFileSync(join(site, 'index.html'), '<!doctype html><title>demo</title>');
    writeFileSync(join(site, 'data', 'beacons.json'), JSON.stringify({ beacons: [{ text: run }] }));
    expect(siteHits(site).filter((h) => h.where.includes('data/beacons.json')).map((h) => h.rule)).toContain('token-like string');
  });
});

