// Screen-reader detail (accessibility-settings.md T2): its two prefs keys, checked on their own; the map's text
// equivalent in full (exactly as before: summaryText and the co-change lines) or brief (the info lines alone); and the
// status line's aria-live, polite (as before) or off.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { infoLines, summaryText } from '../../../web/src/model/describe.js';
import { systemModel } from '../../../web/src/model/system.js';
import { announceChanges, liveStatus, mapText, summaryDetail } from '../../../web/src/settings/reader.js';
import { DEFAULT_PREFS, readPrefs, startPrefs } from '../../../web/src/ui/prefs.js';
import { miniFog, miniLayout } from '../../fixtures/contract/mini.js';

const record = (o: Record<string, unknown>) => ({ getItem: () => JSON.stringify({ v: 1, ...o }), setItem: () => {} });
function page() {
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  startPrefs('');
}
afterEach(() => {
  page();
  startPrefs('?test=1');
  vi.unstubAllGlobals();
});

describe('the screen-reader keys (T2)', () => {
  it('default to the page as it was, take their values, and fall back alone', () => {
    expect([DEFAULT_PREFS.summaryDetail, DEFAULT_PREFS.announceChanges]).toEqual(['full', true]);
    expect(readPrefs(record({ summaryDetail: 'brief', announceChanges: false }))).toMatchObject({ summaryDetail: 'brief', announceChanges: false });
    const bad = readPrefs(record({ summaryDetail: 'short', announceChanges: 'no', font: 'plain' }));
    expect([bad.summaryDetail, bad.announceChanges, bad.font]).toEqual(['full', true, 'plain']);
  });
});

describe('the map\'s text equivalent (T2)', () => {
  const m = systemModel(miniLayout);
  it('in full is what it was: the summary and the co-change lines', () => {
    page();
    expect(mapText(m, null, miniFog, null, ['a link'])).toBe([summaryText(m, null, miniFog, null), 'a link'].join('. '));
    expect(mapText(m, 0, miniFog, null, [])).toBe(summaryText(m, 0, miniFog, null));
  });
  it('brief is the info lines alone', () => {
    page();
    summaryDetail.set('brief');
    expect(mapText(m, null, miniFog, null, ['a link'])).toBe(infoLines(m, null, miniFog, null).join('. '));
    expect(mapText(m, null, miniFog, null, [])).not.toContain('planets:');
    expect(mapText(m, 0, miniFog, null, []).length).toBeLessThanOrEqual(summaryText(m, 0, miniFog, null).length);
  });
});

describe('the status line (T2)', () => {
  it('is polite until announcements are off, and polite again when they are back', () => {
    page();
    const attrs: Record<string, string> = {};
    liveStatus({ setAttribute: (k: string, v: string) => { attrs[k] = v; } } as unknown as HTMLElement);
    expect(attrs['aria-live']).toBe('polite');
    announceChanges.set(false);
    expect(attrs['aria-live']).toBe('off');
    announceChanges.set(true);
    expect(attrs['aria-live']).toBe('polite');
  });
});
