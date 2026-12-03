// The view's input boundary (#30): layout/fog checks, the token, the event stream, the label font,
// and the CPU noise port the cloud placement relies on.
import { describe, expect, it } from 'vitest';
import type { FogView } from '../../src/core/contract/fog.js';
import { FONT_HEIGHT, MISSING, glyph, hasGlyph, rasterText } from '../../web/src/labels/font.js';
import { EventStreamParser, parseLiveEvent } from '../../web/src/data/sse.js';
import { tokenFromHash } from '../../web/src/data/token.js';
import { MAX_GRID_CELLS, checkDiff, checkFog, checkLayout, checkTreeSource, checkUnseen } from '../../web/src/model/validate.js';
import { cellHash, crackMask, crackShare, poolField, snoise, voronoiCells } from '../../web/src/render/noise.js';
import { miniFog, miniLayout } from '../fixtures/contract/mini.js';

const errorsOf = (v: unknown) => { const c = checkLayout(v); return c.ok ? [] : c.errors; };

describe('checkLayout', () => {
  it('rejects a grid too big for the fog\'s neighbour search, with a readable error (Qodo PR #117 r5)', () => {
    const big = structuredClone(miniLayout) as unknown as { planets: { surface: { grid: Record<string, unknown> } }[] };
    big.planets[0]!.surface.grid['cells'] = MAX_GRID_CELLS + 1;
    expect(errorsOf(big)).toEqual([`layout.planets[0].surface.grid.cells must be between 1 and ${MAX_GRID_CELLS}`]);
    big.planets[0]!.surface.grid['cells'] = MAX_GRID_CELLS;
    expect(errorsOf(big)).toEqual([]);
  });

  it('accepts the contract fixture', () => {
    expect(checkLayout(structuredClone(miniLayout)).ok).toBe(true);
  });

  it('names what is wrong, with its path', () => {
    const bad = structuredClone(miniLayout) as unknown as { planets: Record<string, unknown>[] };
    bad.planets[1]!['radiusMilli'] = 7.5;
    (bad.planets[2]!['health'] as Record<string, unknown>)['band'] = 'mauve';
    (bad.planets[0]!['slot'] as Record<string, unknown>)['phaseMilliturn'] = 1000;
    expect(errorsOf(bad)).toEqual([
      'layout.planets[0].slot.phaseMilliturn must be between 0 and 999',
      'layout.planets[1].radiusMilli must be an integer',
      'layout.planets[2].health.band must be one of lava, toxic, ash, healthy',
      // the fixture's settlements share their planet's health object, so the clone breaks theirs too
      'layout.planets[2].surface.settlements[0].health.band must be one of lava, toxic, ash, healthy',
      'layout.planets[2].surface.settlements[1].health.band must be one of lava, toxic, ash, healthy',
    ]);
  });

  it('checks the rest of the contract too: source, constants, star and the surface records', () => {
    const bad = structuredClone(miniLayout) as unknown as Record<string, Record<string, unknown>>;
    delete bad['source'];
    delete bad['constants']!['moonCap'];
    bad['star']!['repoId'] = '';
    const docs = (bad['planets'] as unknown as Record<string, Record<string, unknown>>[])[2]!;
    (docs['surface']!['grid'] as Record<string, unknown>)['kind'] = 'hex';
    ((docs['surface']!['settlements'] as Record<string, unknown>[])[0]!)['size'] = 9;
    expect(errorsOf(bad)).toEqual([
      'layout.source must be an object',
      'layout.constants.moonCap must be an integer',
      'layout.star.repoId must be a non-empty string',
      'layout.planets[2].surface.grid.kind must be "fibonacci"',
      'layout.planets[2].surface.settlements[0].size must be between 1 and 4',
    ]);
  });

  it('accepts content roots and zones (#71), and names a bad one', () => {
    const roots = structuredClone(miniLayout);
    roots.source.roots = ['packages', 'src'];
    roots.planets[0]!.zone = 'content';
    expect(checkLayout(roots).ok).toBe(true);
    const bad = structuredClone(miniLayout) as unknown as { source: Record<string, unknown>; planets: Record<string, unknown>[] };
    bad.source['roots'] = ['src', ''];
    bad.planets[1]!['zone'] = 'inner';
    delete bad.planets[2]!['zone'];
    expect(errorsOf(bad)).toEqual([
      'layout.source.roots[1] must be a non-empty string',
      'layout.planets[1].zone must be one of content, outer',
      'layout.planets[2].zone must be one of content, outer',
    ]);
    delete bad.source['roots'];
    expect(errorsOf(bad)[0]).toBe('layout.source.roots must be an array');
  });

  it('refuses other schemas and non-objects without listing every field', () => {
    expect(errorsOf({ schemaVersion: 'layout.2' })).toEqual(['layout.schemaVersion must be "layout.1" (got "layout.2")']);
    expect(errorsOf(null)).toEqual(['layout must be an object']);
    expect(errorsOf([])).toEqual(['layout must be an object']);
  });

  it('caps a garbage document at a short list', () => {
    const errs = errorsOf({ schemaVersion: 'layout.1', planets: Array.from({ length: 20 }, () => ({})) });
    expect(errs).toHaveLength(9);
    expect(errs.at(-1)).toMatch(/^…and \d+ more$/);
  });
});

describe('checkFog', () => {
  it('refuses a fog view with its required fields missing', () => {
    const c = checkFog({ schemaVersion: 'fog.2', head: '1'.repeat(40), files: [], planets: [{}], star: {} });
    expect(c.ok ? [] : c.errors).toEqual([
      'fog.baseline must be a full commit id (40 or 64 lowercase hex digits)',
      'fog.charted must be a boolean',
      'fog.planets[0].dirId must be a non-empty string',
      'fog.planets[0].total must be an integer',
      'fog.planets[0].fogged must be an integer',
      'fog.planets[0].haze must be an integer',
      'fog.planets[0].clear must be an integer',
      'fog.star.total must be an integer',
      '…and 4 more', // the star's fogged, haze and clear, and the missing mastery (#210): the list stays short (MAX_ERRORS)
    ]);
    const counts = checkFog({ ...structuredClone(miniFog), star: { total: 1, fogged: 2, haze: 0, clear: 0 } });
    expect(counts.ok ? [] : counts.errors).toEqual(['fog.star fogged, haze and clear must add up to total']);
  });

  it('#201: refuses a fog.1 view (its clear meant "nothing to review", not "understood"), so the view draws everything fogged (Rule 1)', () => {
    const old = { ...structuredClone(miniFog), schemaVersion: 'fog.1' };
    expect(checkFog(old)).toEqual({ ok: false, errors: ['fog.schemaVersion must be "fog.2" (got "fog.1")'] });
  });

  it('accepts the contract fixture and refuses a broken one', () => {
    expect(checkFog(structuredClone(miniFog)).ok).toBe(true);
    const c = checkFog({ ...structuredClone(miniFog), files: [{ fileId: 'x', state: 'charted' }], mastery: { ...structuredClone(miniFog.mastery), files: [{ fileId: 'x', weight: 1 }] } });
    expect(c.ok ? [] : c.errors).toEqual([
      'fog.files[0].fileId must start with "f_"',
      'fog.files[0].state must be one of fogged, haze, clear',
      'fog.files[0].reasons must be an array',
      'fog.files[0].since must be a full commit id (40 or 64 lowercase hex digits)',
    ]);
  });
});

describe('checkFog: mastery by weight (#210)', () => {
  const errors = (patch: (m: typeof miniFog.mastery) => unknown) => {
    const c = checkFog({ ...structuredClone(miniFog), mastery: patch(structuredClone(miniFog.mastery)) });
    return c.ok ? [] : c.errors;
  };

  it('refuses a fog view without its mastery, so the view draws everything fogged until a whole one arrives (Rule 1)', () => {
    const rest: Partial<FogView> = structuredClone(miniFog);
    delete rest.mastery;
    const c = checkFog(rest);
    expect(c.ok ? [] : c.errors).toEqual(['fog.mastery must be an object']);
  });

  it('needs one positive whole weight per file, in the fog\'s file order', () => {
    expect(errors((m) => ({ ...m, files: m.files.slice(1) }))[0]).toBe('fog.mastery.files must hold one weight per file of fog.files');
    expect(errors((m) => ({ ...m, files: [m.files[1], m.files[0], ...m.files.slice(2)] }))).toEqual([
      'fog.mastery.files[0].fileId must be fog.files\' file at the same place', 'fog.mastery.files[1].fileId must be fog.files\' file at the same place']);
    expect(errors((m) => ({ ...m, files: m.files.map((f, i) => (i === 0 ? { ...f, weight: 0 } : f)) }))).toEqual(['fog.mastery.files[0].weight must be between 1 and 9007199254740991']);
    expect(errors((m) => ({ ...m, files: m.files.map((f, i) => (i === 0 ? { ...f, weight: 1.5 } : f)) }))).toEqual(['fog.mastery.files[0].weight must be an integer']);
  });

  it('needs each body\'s weights, the clear share at most the whole, and at most MASTERY.start well-formed start files', () => {
    expect(errors((m) => ({ ...m, star: { ...m.star, clearWeight: m.star.weight + 1 } }))).toEqual(['fog.mastery.star.clearWeight must not exceed weight']);
    expect(errors((m) => ({ ...m, planets: m.planets.slice(1) }))[0]).toBe('fog.mastery.planets must hold one entry per planet of fog.planets');
    expect(errors((m) => ({ ...m, planets: [{ ...m.planets[0]!, dirId: 'd_ffffffffffff' }, ...m.planets.slice(1)] }))).toEqual(['fog.mastery.planets[0].dirId must be fog.planets\' planet at the same place']);
    const s = miniFog.mastery.star.start[0]!;
    expect(errors((m) => ({ ...m, star: { ...m.star, start: Array.from({ length: 6 }, () => s) } }))).toEqual(['fog.mastery.star.start must hold at most 5 files']);
    expect(errors((m) => ({ ...m, star: { ...m.star, start: [{ ...s, state: 'clear', path: '', weight: 0 }] } }))).toEqual([
      'fog.mastery.star.start[0].path must be a non-empty string', 'fog.mastery.star.start[0].state must be one of fogged, haze',
      'fog.mastery.star.start[0].weight must be between 1 and 9007199254740991']);
  });
});

describe('checkFog: mastery reconciled with the fog\'s files (#210, Qodo 448eb51f)', () => {
  const errors = (patch: (f: typeof miniFog) => unknown) => {
    const c = checkFog(patch(structuredClone(miniFog)));
    return c.ok ? [] : c.errors;
  };
  const web = 1; // mini's web planet: one fogged start file, f_00000000000d, weight 30

  it('needs every start file to be one of the fog\'s files not yet clear, at its own level and weight, once, heaviest first', () => {
    const s = miniFog.mastery.planets[web]!.start[0]!;
    const withStart = (start: unknown[]) => (f: typeof miniFog) => ({ ...f, mastery: { ...f.mastery, planets: f.mastery.planets.map((b, i) => (i === web ? { ...b, start } : b)) } });
    expect(errors(withStart([{ ...s, fileId: 'f_ffffffffffff' }]))).toEqual(['fog.mastery.planets[1].start[0] must be a file of fog.files not yet clear, at its level and weight']);
    expect(errors(withStart([{ ...s, fileId: 'f_00000000000a', weight: 35 }]))).toEqual(['fog.mastery.planets[1].start[0] must be a file of fog.files not yet clear, at its level and weight']); // a clear file
    expect(errors(withStart([{ ...s, state: 'haze' }]))).toEqual(['fog.mastery.planets[1].start[0] must be a file of fog.files not yet clear, at its level and weight']);
    expect(errors(withStart([{ ...s, weight: 31 }]))).toEqual(['fog.mastery.planets[1].start[0] must be a file of fog.files not yet clear, at its level and weight']);
    expect(errors(withStart([s, s]))).toEqual(['fog.mastery.planets[1].start[1] must not repeat a file']);
    const star = [miniFog.mastery.star.start[0]!, { fileId: 'f_000000000011', path: 'test/data/sample.json', state: 'haze', weight: 3 }]; // the shape allows it
    expect(errors((f) => ({ ...f, mastery: { ...f.mastery, star: { ...f.mastery.star, start: star } } }))).toEqual([]);
    expect(errors((f) => ({ ...f, mastery: { ...f.mastery, star: { ...f.mastery.star, start: [star[1], star[0]] } } }))).toEqual(['fog.mastery.star.start must be heaviest first']);
  });

  it('needs the bodies\' weights to add up to the files\' weights, the clear share to the clear files\', and each body to weigh at least its file count', () => {
    const bump = (key: 'weight' | 'clearWeight', by: number) => (f: typeof miniFog) => ({ ...f, mastery: { ...f.mastery, star: { ...f.mastery.star, [key]: f.mastery.star[key] + by } } });
    expect(errors(bump('weight', 1))).toEqual(['fog.mastery the bodies\' weights must add up to the files\' weights']);
    expect(errors(bump('clearWeight', -1))).toEqual(['fog.mastery the bodies\' clear weights must add up to the clear files\' weights']);
    const light = (f: typeof miniFog) => ({ ...f, mastery: { ...f.mastery, planets: f.mastery.planets.map((b, i) => (i === web ? { ...b, weight: 24, clearWeight: 24 } : b)),
      star: { ...f.mastery.star, weight: f.mastery.star.weight + 102, clearWeight: f.mastery.star.clearWeight + 72 } } });
    expect(errors(light)).toEqual(['fog.mastery.planets[1] must weigh at least 1 per file and per clear file']); // 25 files can't weigh 24
  });
});

describe('tokenFromHash', () => {
  const T = 'aB3-_cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ5a'; // 43 chars: 32 bytes in base64url, as #32 makes it
  it('reads #t=<token>', () => {
    expect(tokenFromHash(`#t=${T}`)).toBe(T);
    expect(tokenFromHash(`#x=1&t=${T}`)).toBe(T);
  });
  it('refuses a missing, short or unsafe token', () => {
    expect(tokenFromHash('')).toBeNull();
    expect(tokenFromHash('#t=')).toBeNull();
    expect(tokenFromHash('#t=short')).toBeNull();
    expect(tokenFromHash(`#t=${T}%0d%0aX-Evil: 1`)).toBeNull();
    expect(tokenFromHash(`#t=${'a'.repeat(300)}`)).toBeNull();
  });
});

describe('EventStreamParser', () => {
  const H = 'abc'.padEnd(40, '0');
  const ev = (type: string) => `data: {"type":"${type}","head":"${H}"}`;
  it('parses events split across chunks and CRLF boundaries', () => {
    const p = new EventStreamParser();
    const text = `: commet live updates\r\n\r\n${ev('layout')}\r\n\r\n${ev('fog')}\n\n`;
    const out = [];
    for (let i = 0; i < text.length; i += 3) out.push(...p.push(text.slice(i, i + 3)));
    expect(out).toEqual([{ type: 'layout', head: H }, { type: 'fog', head: H }]);
    expect(p.rejected).toBe(0);
  });

  it('splits a CR from its LF across chunks without a phantom event', () => {
    const p = new EventStreamParser();
    expect(p.push(`${ev('snapshot')}\r`)).toEqual([]);
    expect(p.push('\n\r')).toEqual([{ type: 'snapshot', head: H }]);
    expect(p.push('\n')).toEqual([]);
  });

  it('counts events that are not LiveEvents instead of passing them on', () => {
    const p = new EventStreamParser();
    expect(p.push('data: nope\n\ndata: {"type":"chart","head":"x"}\n\n')).toEqual([]);
    expect(p.rejected).toBe(2);
    expect(parseLiveEvent('{"type":"fog"}')).toBeNull();
  });

  it('takes the server\'s rescan outcomes (#95) only with a boolean and a whole exit code 0–255', () => {
    expect(parseLiveEvent('{"type":"rescan","ok":false,"exitCode":5}')).toEqual({ type: 'rescan', ok: false, exitCode: 5 });
    expect(parseLiveEvent('{"type":"rescan","ok":true,"exitCode":0,"extra":"dropped"}')).toEqual({ type: 'rescan', ok: true, exitCode: 0 });
    for (const bad of ['{"type":"rescan","ok":"no","exitCode":5}', '{"type":"rescan","ok":false}', '{"type":"rescan","ok":false,"exitCode":1.5}',
      '{"type":"rescan","ok":false,"exitCode":-1}', '{"type":"rescan","ok":false,"exitCode":256}', '{"type":"rescan","ok":false,"exitCode":"5"}']) {
      expect(parseLiveEvent(bad), bad).toBeNull();
    }
  });
});

describe('#270: the view refuses a head that isn\'t a full commit id (src/core/sha.ts isSha)', () => {
  const BAD = ['abc', 'x', 'HEAD~1', '--output=x', 'A'.repeat(40), 'a'.repeat(39), 'a'.repeat(41), `${'a'.repeat(40)}\n`, 'g'.repeat(40), 7];
  const SHA256 = 'b'.repeat(64);
  const sayHead = (errors: string[], at: string) => errors.some((e) => e.startsWith(`${at} must be a full commit id`));
  const errs = (c: { ok: boolean; errors?: string[] }) => (c.ok ? [] : c.errors!);

  it('in the layout (layout.source.head), which GET /api/layout still serves from a damaged layout', () => {
    for (const head of BAD) expect(sayHead(errs(checkLayout({ ...structuredClone(miniLayout), source: { ...miniLayout.source, head } })), 'layout.source.head'), String(head)).toBe(true);
    expect(checkLayout({ ...structuredClone(miniLayout), source: { ...miniLayout.source, head: SHA256 } }).ok, 'a SHA-256 repo').toBe(true);
  });

  it('in the fog view (fog.head)', () => {
    for (const head of BAD) expect(sayHead(errs(checkFog({ ...structuredClone(miniFog), head })), 'fog.head'), String(head)).toBe(true);
    expect(checkFog({ ...structuredClone(miniFog), head: SHA256 }).ok).toBe(true);
  });

  it('in an unknown-head refusal\'s head, and the snapshot\'s (snapshot.repo.head)', () => {
    for (const head of BAD) {
      expect(sayHead(errs(checkUnseen({ ok: false, error: 'unknown-head', head })), 'unseen.head'), String(head)).toBe(true);
      expect(sayHead(errs(checkTreeSource({ schemaVersion: '0.2', repo: { head }, dirs: [], files: [] })), 'snapshot.repo.head'), String(head)).toBe(true);
    }
    expect(checkUnseen({ ok: false, error: 'unknown-head', head: SHA256 }).ok).toBe(true);
    expect(checkTreeSource({ schemaVersion: '0.2', repo: { head: SHA256 }, dirs: [], files: [] }).ok).toBe(true);
  });

  it('in a live event, which is refused and counted like any other bad one', () => {
    for (const head of BAD) expect(parseLiveEvent(JSON.stringify({ type: 'fog', head })), String(head)).toBeNull();
    expect(parseLiveEvent(JSON.stringify({ type: 'fog', head: SHA256 }))).toEqual({ type: 'fog', head: SHA256 });
    const p = new EventStreamParser();
    expect(p.push('data: {"type":"layout","head":"abc"}\n\n')).toEqual([]);
    expect(p.rejected).toBe(1);
  });
});

describe('#270: the view\'s other commit-id fields refuse a short or garbage id too', () => {
  const BAD = ['abc', 'HEAD~1', 'A'.repeat(40), 'a'.repeat(39), `${'a'.repeat(40)}\n`, 7];
  const SHA = '9'.repeat(40), SHA256 = 'b'.repeat(64);
  const says = (c: { ok: boolean; errors?: string[] }, at: string) => !c.ok && c.errors!.some((e) => e.startsWith(`${at} must be a full commit id`));
  const firstSince = miniFog.files.findIndex((f) => f.since !== null);
  const unseen = { ok: true, at: SHA, home: null, files: [{ fileId: 'f_00000000000a', path: 'a.ts', since: SHA, reasons: ['agent'] }] };
  const diff = { ok: true, fileId: 'f_00000000000a', at: SHA, since: SHA, base: SHA, truncated: false, shownLines: 0, sections: [] };
  const cases: [string, (id: unknown) => { ok: boolean; errors?: string[] }][] = [
    ['fog.baseline', (id) => checkFog({ ...structuredClone(miniFog), baseline: id })],
    [`fog.files[${firstSince}].since`, (id) => checkFog({ ...structuredClone(miniFog), files: miniFog.files.map((f, i) => (i === firstSince ? { ...f, since: id } : f)) })],
    ['unseen.at', (id) => checkUnseen({ ...unseen, at: id })],
    ['unseen.files[0].since', (id) => checkUnseen({ ...unseen, files: [{ ...unseen.files[0]!, since: id }] })],
    ['diff.at', (id) => checkDiff({ ...diff, at: id })],
    ['diff.since', (id) => checkDiff({ ...diff, since: id })],
    ['diff.base', (id) => checkDiff({ ...diff, base: id })],
  ];

  it.each(cases)('%s', (at, check) => {
    expect(firstSince).toBeGreaterThanOrEqual(0);
    for (const id of BAD) expect(says(check(id), at), `${at} = ${JSON.stringify(id)}`).toBe(true);
    expect(check(SHA).ok, 'a full id').toBe(true);
    expect(check(SHA256).ok, 'a SHA-256 repo\'s').toBe(true);
  });

  it('keeps null where the contract allows it (no baseline, no unseen range, no base)', () => {
    expect(checkFog({ ...structuredClone(miniFog), baseline: null }).ok).toBe(true);
    expect(checkDiff({ ...diff, since: null, base: null }).ok).toBe(true);
  });
});

describe('bitmap font', () => {
  it('has rectangular glyphs no taller than a line', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ._-/:()[]+#@') {
      expect(hasGlyph(ch)).toBe(true);
      const g = glyph(ch);
      expect(g.length).toBeLessThanOrEqual(FONT_HEIGHT);
      expect(new Set(g.map((r) => r.length)).size).toBe(1);
    }
  });

  it('draws an accented letter as its base letter, so names stay readable and distinct', () => {
    expect(glyph('é')).toBe(glyph('e'));
    expect(glyph('Å')).toBe(glyph('A'));
    expect(rasterText('café').w).toBe(rasterText('cafe').w);
  });

  it('draws a missing character as ?, never dropping it', () => {
    expect(glyph('€')).toBe(glyph(MISSING));
    expect(rasterText('a€').w).toBe(rasterText('a?').w);
  });

  it('rasterises proportionally with one column between glyphs', () => {
    expect(rasterText('').w).toBe(0);
    expect(rasterText('i').w).toBe(1);
    expect(rasterText('ii').w).toBe(3);
    const m = rasterText('l');
    expect(m.h).toBe(FONT_HEIGHT);
    expect([...m.bits].filter(Boolean).length).toBe(5);
  });
});

// Reference values from the asset viewer's CPU port (feature/asset-library, mockups/asset-viewer/snoise.js
// at 7157db7), which its own tests pin to the GPU. The cloud and lava-smoke placement read these fields.
describe('noise port', () => {
  it('matches the asset viewer bit for bit', () => {
    expect([snoise(0.1, 0.2, 0.3), snoise(12.5, -3.25, 7.75), snoise(-40.1, 22.2, 5.5)])
      .toEqual([-0.4755018089449937, -0.21659883932658466, 0.25768833332524144]);
    expect(voronoiCells(12.5, -3.25, 7.75)).toEqual({ edge: 0.10510303601226638, own: [12, -4, 7], across: [13, -4, 8] });
    expect(voronoiCells(0.1, 0.2, 0.3)).toEqual({ edge: 0.0012869078388235828, own: [0, 0, 0], across: [-1, 0, 0] });
    expect(cellHash(3, -7, 11)).toEqual([0.8706699013710022, 0.6686618328094482, 0.3691217601299286]);
    expect(poolField([3, -7, 11], [1.5, 2.5, 3.5], 0.3)).toBe(0.3822817196996733);
    expect(crackMask([0.6, 0, 0.8], 3.2, [1.5, 2.5, 3.5])).toBe(0.7328528249025473);
    expect(crackShare(0.7, 0.25, 0.1)).toBe(1);
  });
});
