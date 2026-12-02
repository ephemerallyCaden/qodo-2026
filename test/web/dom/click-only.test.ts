// Click-only mode (accessibility-settings.md T3): its prefs key, checked on its own and shown as html[data-click-only]
// only when on, and the bar's buttons covering every key the map answers (from the same tables its handler reads).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clickOnly } from '../../../web/src/settings/click-bar.js';
import { ACTION_KEYS, FLY_KEYS, VIEW_KEYS } from '../../../web/src/ui/input.js';
import { DEFAULT_PREFS, readPrefs, startPrefs } from '../../../web/src/ui/prefs.js';

const record = (o: Record<string, unknown>) => ({ getItem: () => JSON.stringify({ v: 1, ...o }), setItem: () => {} });
function page(raw: Record<string, unknown> | null) {
  const root = { dataset: {} as Record<string, string> };
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('localStorage', raw ? record(raw) : { getItem: () => null, setItem: () => {} });
  return root;
}
afterEach(() => {
  page(null);
  startPrefs('?test=1');
  vi.unstubAllGlobals();
});

describe('the click-only key (T3)', () => {
  it('is off by default, takes a boolean, and falls back alone', () => {
    expect(DEFAULT_PREFS.clickOnly).toBe(false);
    expect(readPrefs(record({ clickOnly: true })).clickOnly).toBe(true);
    const bad = readPrefs(record({ clickOnly: 'on', font: 'plain' }));
    expect([bad.clickOnly, bad.font]).toEqual([false, 'plain']);
  });

  it('shows as html[data-click-only] only when on, and test mode reads none', () => {
    const root = page({ clickOnly: true });
    startPrefs('');
    expect(root.dataset).toEqual({ clickOnly: '' });
    clickOnly.set(false);
    expect(root.dataset).toEqual({});
    const test = page({ clickOnly: true });
    startPrefs('?test=1');
    expect(test.dataset).toEqual({});
  });

  it('has a button for every key of the map: the bar reads the handler\'s own tables', () => {
    expect([...ACTION_KEYS, ...FLY_KEYS].map((b) => b.does).sort()).toEqual(VIEW_KEYS.map((b) => b.does).sort());
    expect(ACTION_KEYS.map((b) => b.action).sort()).toEqual(['home', 'next', 'previous', 'release']);
    expect(FLY_KEYS.map((b) => b.fly).sort()).toEqual(['back', 'down', 'forward', 'left', 'right', 'up']);
  });
});
