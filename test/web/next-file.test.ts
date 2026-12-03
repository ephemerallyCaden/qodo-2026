// Map chrome C's "review next file" (web/src/ui/next-file.ts): which file it opens, and on which body. The mini
// fixture's start lists: the star's smoke.test.ts (fogged, weight 9), web's web/app.ts (fogged, 30), docs's
// docs/more.md (misted, 6); src has none.
import { describe, expect, it } from 'vitest';
import type { FogView } from '../../src/core/contract/fog.js';
import { systemModel } from '../../web/src/model/system.js';
import { nextFile, nextText } from '../../web/src/ui/next-file.js';
import { miniFog, miniLayout } from '../fixtures/contract/mini.js';

const model = systemModel(miniLayout);
const [src, web, docs] = miniLayout.planets.map((p) => p.dirId);
/** The mini fog with every start list emptied, and `files` replaced. */
const bare = (files: FogView['files']): FogView => ({
  ...miniFog, files,
  mastery: { ...miniFog.mastery, star: { ...miniFog.mastery.star, start: [] }, planets: miniFog.mastery.planets.map((p) => ({ ...p, start: [] })) },
});

describe('review next file', () => {
  it('takes the focused planet\'s first unread start-here file', () => {
    expect(nextFile(miniFog, model, web!)).toMatchObject({ fileId: 'f_00000000000d', path: 'web/app.ts', home: web, state: 'fogged', from: 'planet' });
  });

  it('in free flight, or on a planet with nothing unread, takes the system\'s heaviest unread file, on its own body', () => {
    const want = { fileId: 'f_00000000000d', path: 'web/app.ts', home: web, from: 'system' };
    expect(nextFile(miniFog, model, null)).toMatchObject(want);
    expect(nextFile(miniFog, model, src!)).toMatchObject(want); // src has no start list
    expect(nextFile(miniFog, model, docs!)).toMatchObject(want); // docs's only one is misted: an unread file comes first
  });

  it('a star file comes with the star as its body', () => {
    const fog: FogView = { ...miniFog, mastery: { ...miniFog.mastery, planets: miniFog.mastery.planets.map((p) => ({ ...p, start: [] })) } };
    expect(nextFile(fog, model, null)).toMatchObject({ fileId: 'f_000000000003', path: 'smoke.test.ts', home: null, from: 'system' });
  });

  it('without a start list, takes the first fogged file by id that the map draws', () => {
    const settled = miniLayout.planets[0]!.surface.settlements[0]!.fileId;
    const fog = bare([{ fileId: 'f_zzzzzzzzzzzz' as never, state: 'fogged', reasons: ['agent'], since: null }, // not drawn: skipped
      { fileId: settled, state: 'fogged', reasons: ['agent'], since: null }]);
    expect(nextFile(fog, model, null)).toEqual({ fileId: settled, path: null, state: 'fogged', weight: null, home: src, from: 'fogged' });
  });

  it('with nothing unread, the first misted file, whose next step is a mission; nothing at all: null', () => {
    const misted: FogView = { ...miniFog, mastery: { ...miniFog.mastery, star: { ...miniFog.mastery.star, start: [] },
      planets: miniFog.mastery.planets.map((p) => ({ ...p, start: p.start.filter((f) => f.state === 'haze') })) } };
    const noneFogged = { ...misted, files: misted.files.map((f) => ({ ...f, state: f.state === 'fogged' ? 'haze' as const : f.state })) };
    expect(nextFile(noneFogged, model, null)).toMatchObject({ path: 'docs/more.md', state: 'haze', home: docs });
    expect(nextFile(bare([]), model, null)).toBeNull();
    expect(nextFile(null, model, null)).toBeNull(); // no usable fog view (Rule 1): nothing is offered as next
  });

  it('says the file, its level and the body the map went to', () => {
    expect(nextText(nextFile(miniFog, model, null)!, model)).toBe('review next file: web/app.ts, fogged, on the planet web');
    expect(nextText({ fileId: 'f_000000000003' as never, path: null, state: 'fogged', weight: null, home: null, from: 'fogged' }, model))
      .toBe('review next file: the first fogged file, fogged, on the star');
  });
});
