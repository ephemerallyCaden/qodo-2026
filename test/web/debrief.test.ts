// The agent debrief's rules (#213 AC 1–4): which sessions can be debriefed (only real ones of yours with files
// at HEAD, never inferred: Rule 6), the mission it starts, what its mark says (debriefed once the fog shows
// every file it edited clear, how many a partial debrief cleared; never without evidence, Rule 1), which new
// session the notice offers and when it may show.
import { describe, expect, it } from 'vitest';
import type { DroneSession } from '../../src/core/contract/drones.js';
import type { FogView } from '../../src/core/contract/fog.js';
import type { FileId, SessionKey } from '../../src/core/snapshot/types.js';
import { debriefable, debriefMark, debriefTarget, markText, noticeAllowed, noticeFor, noticeText } from '../../web/src/drones/debrief.js';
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

describe("a session's debrief mark, from the fog alone", () => {
  it('is "debriefed" only when the fog shows every file the session edited at HEAD clear', () => {
    expect(debriefMark([F(1), F(2)], null, fog({ [F(1)]: 'clear', [F(2)]: 'clear', [F(3)]: 'fogged' }))).toEqual({ kind: 'debriefed' });
    expect(debriefMark([F(1), F(2)], null, fog({ [F(1)]: 'clear', [F(2)]: 'haze' }))).toBeNull(); // read, not understood
    expect(debriefMark([F(1), F(2)], null, fog({ [F(1)]: 'clear' }))).toBeNull(); // a file the fog doesn't list: no evidence
    expect(debriefMark([F(1)], new Set([F(1)]), null)).toBeNull();
    expect(debriefMark([], new Set(), fog({}))).toBeNull(); // nothing to prove
    expect(debriefMark(null, new Set([F(1)]), fog({ [F(1)]: 'clear' }))).toBeNull(); // the session's files unknown
  });

  it("after a debrief that cleared only some files, says how many of the session's files it cleared that are still clear (Qodo 06a6df48)", () => {
    expect(debriefMark([F(1), F(2), F(3)], new Set([F(1), F(2)]), fog({ [F(1)]: 'clear', [F(2)]: 'clear', [F(3)]: 'fogged' }))).toEqual({ kind: 'partly', cleared: 2, total: 3 });
    // a file it cleared that changed since (a later commit): no longer counted (Qodo cd19b254)
    expect(debriefMark([F(1), F(2), F(3)], new Set([F(1), F(2)]), fog({ [F(1)]: 'clear', [F(2)]: 'haze', [F(3)]: 'fogged' }))).toEqual({ kind: 'partly', cleared: 1, total: 3 });
    expect(debriefMark([F(1), F(2)], new Set([F(1)]), fog({ [F(1)]: 'haze', [F(2)]: 'fogged' }))).toBeNull();
    // clear by another quiz, with no debrief of it: no partial mark
    expect(debriefMark([F(1), F(2)], null, fog({ [F(1)]: 'clear', [F(2)]: 'fogged' }))).toBeNull();
  });

  it('is worded for what it is', () => {
    expect(markText({ kind: 'debriefed' })).toBe('debriefed: what it changed has been quizzed and cleared');
    expect(markText({ kind: 'partly', cleared: 2, total: 3 })).toBe('debriefed: 2 of 3 files cleared');
    expect(markText({ kind: 'partly', cleared: 1, total: 1 })).toBe('debriefed: 1 of 1 file cleared');
    expect(markText(null)).toBeNull();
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
