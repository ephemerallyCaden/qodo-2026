// The feature registry (src/server/routes/index.ts): each option a feature wires is wired by one feature only,
// as each path is served by one route only (Qodo PR #392 4f3a88a4).
import { describe, expect, it } from 'vitest';
import { FEATURES, mergeWired, wireAll } from '../../src/server/routes/index.js';
import { realTempDir } from '../fixtures/tmp.js';

describe('wireAll', () => {
  it('refuses two features wiring the same option, rather than letting the later one win', () => {
    const fog = async () => 'one';
    expect(() => mergeWired([{ fog }, { chart: fog }, { fog: async () => 'two' }])).toThrow('two features wire fog');
    expect(() => mergeWired([{ quiz: 1 }, { quiz: undefined }])).toThrow('two features wire quiz');
  });

  it('merges distinct slices whole, a key named like an Object.prototype member included', () => {
    expect(mergeWired([{ a: 1, b: 2 }, { toString: 3 }, {}, { constructor: 4 }])).toEqual({ a: 1, b: 2, toString: 3, constructor: 4 });
  });

  it('wires every feature\'s slice of the real list, each key once', () => {
    const dir = realTempDir('commet-registry-');
    const o = wireAll({ repoDir: dir, stateDir: dir });
    const keys = FEATURES.flatMap((f) => (f.wire ? Object.keys(f.wire({ repoDir: dir, stateDir: dir })) : []));
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(o).sort()).toEqual([...keys].sort());
    for (const key of ['stateDir', 'fog', 'chart', 'drones', 'droneDetail', 'beacons', 'beacon', 'diff', 'unseen', 'agent', 'tour', 'tourSeen', 'quiz', 'drill', 'daily', 'summary']) {
      expect(keys, key).toContain(key);
    }
  });
});
