// The agent debrief's rules (#213 AC 1–4): which sessions can be debriefed (only real ones of yours with files
// at HEAD, never inferred: Rule 6), the mission it starts, when the fog proves one debriefed (every file it
// edited clear; never without evidence, Rule 1), which new session the notice offers and when it may show.
import { describe, expect, it } from 'vitest';
import type { DroneSession } from '../../src/core/contract/drones.js';
import type { FogView } from '../../src/core/contract/fog.js';
import type { FileId, SessionKey } from '../../src/core/snapshot/types.js';
import { clearByFog, debriefable, debriefTarget, noticeAllowed, noticeFor, noticeText } from '../../web/src/drones/debrief.js';
import { droneLabels, entryOf, entryWith } from '../../web/src/drones/select.js';

const session = (n: number, o: Partial<DroneSession> = {}): DroneSession => ({
  key: `s_${String(n).padStart(12, '0')}` as SessionKey, seed: n, tool: 'claude-code', kind: 'main', parentKey: null, agentType: null,
  startedAt: '2026-12-02T10:00:00Z', endedAt: `2026-12-02T1${n}:00:00Z`, branch: 'main', model: 'claude-x', inferred: false, home: 'd_00000000000a', ...o,
});
const F = (n: number) => `f_${String(n).padStart(12, '0')}` as FileId;
const fog = (levels: Record<string, 'fogged' | 'haze' | 'clear'>): Pick<FogView, 'files'> => ({
  files: Object.entries(levels).map(([fileId, state]) => ({ fileId: fileId as FileId, state, reasons: [], since: null })),
});

describe('debriefable and the mission it starts', () => {
  it('is only a real session with files at HEAD', () => {
    expect(debriefable(session(1))).toBe(true);
    expect(debriefable(session(1, { home: 'star' }))).toBe(true);
    expect(debriefable(session(1, { inferred: true }))).toBe(false); // a person's own commits grouped by time: Rule 6
    expect(debriefable(session(1, { home: null }))).toBe(false); // nothing of it at HEAD to ask about
  });

  it('is a debrief of that session, titled by its tool, home and end, with outside text made plain', () => {
    expect(debriefTarget(session(2), 'src/core')).toEqual({ mode: 'debrief', session: session(2).key, title: 'claude-code session on src/core, ended 2026-12-02 12:00:00 UTC' });
    expect(debriefTarget(session(2, { tool: 'co\u0007dex' }), 'x').title.startsWith('co dex session on x')).toBe(true);
  });
});

describe('clearByFog', () => {
  it('is true only when the fog shows every file the session edited clear', () => {
    expect(clearByFog([F(1), F(2)], fog({ [F(1)]: 'clear', [F(2)]: 'clear', [F(3)]: 'fogged' }))).toBe(true);
    expect(clearByFog([F(1), F(2)], fog({ [F(1)]: 'clear', [F(2)]: 'haze' }))).toBe(false); // read, not understood
    expect(clearByFog([F(1), F(2)], fog({ [F(1)]: 'clear' }))).toBe(false); // a file the fog doesn't list: no evidence
    expect(clearByFog([F(1)], null)).toBe(false);
    expect(clearByFog([], fog({}))).toBe(false); // nothing to prove
  });
});

describe('the notice', () => {
  it('offers nothing on the first load: those sessions are not new', () => {
    expect(noticeFor([session(1), session(2)], null)).toBeNull();
  });

  it('offers the newest-ended new session that can be debriefed, once', () => {
    const seen = new Set([session(1).key]);
    expect(noticeFor([session(1), session(2), session(3)], seen)?.key).toBe(session(3).key);
    expect(noticeFor([session(1), session(3, { inferred: true }), session(4, { home: null })], seen)).toBeNull();
    expect(noticeFor([session(1)], seen)).toBeNull();
    // equal ends: by key, so the same scan always offers the same one
    expect(noticeFor([session(6, { endedAt: '2026-12-02T15:00:00Z' }), session(5, { endedAt: '2026-12-02T15:00:00Z' })], seen)?.key).toBe(session(5).key);
  });

  it('never shows while a mission, the help legend or a tour card is open', () => {
    const none = { missionOpen: false, helpOpen: false, tourOpen: false };
    expect(noticeAllowed(none)).toBe(true);
    expect(noticeAllowed({ ...none, missionOpen: true })).toBe(false);
    expect(noticeAllowed({ ...none, helpOpen: true })).toBe(false);
    expect(noticeAllowed({ ...none, tourOpen: true })).toBe(false);
  });

  it('says what is new and where, in plain words', () => {
    expect(noticeText(session(1), 'src/core')).toBe('A new claude-code session changed files on src/core. Debrief it: a short quiz on what it changed.');
  });
});

describe("the drone's debriefed mark", () => {
  it('is on its label, selected or not, and nowhere else', () => {
    expect(droneLabels(session(1), true)).toEqual({ label: 'debriefed', selectedLabel: 'claude-code debriefed' });
    expect(droneLabels(session(1, { tool: 'codex' }), true).label).toBe('codex debriefed');
    expect(droneLabels(session(1))).toEqual({ label: null, selectedLabel: 'claude-code' });
    expect(entryWith(session(1), true).label).toBe('debriefed');
    // entryOf stays unary: `.map(entryOf)` passes an index, which must never mark a drone
    expect([session(1), session(2)].map(entryOf).map((e) => e.label)).toEqual([null, null]);
  });
});
