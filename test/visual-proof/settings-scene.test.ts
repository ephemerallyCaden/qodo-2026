// visual-proof's settings scene waits for the HUD's --hud-bottom to catch up after each change (Qodo 8329c40f): a
// build that never publishes it, as a base from before #250 or one without a HUD, must not hang the take.
import { describe, expect, it } from 'vitest';
import { hudBottomSettled } from '../../.claude/skills/visual-proof/scenes/hud-bottom.js';

describe('hudBottomSettled', () => {
  it('holds once the published bottom is the HUD\'s bottom now, rounded up to a whole px', () => {
    expect(hudBottomSettled('48px', 47.2)).toBe(true);
    expect(hudBottomSettled('48px', 48)).toBe(true);
  });
  it('waits while the published bottom is an old one (the HUD grew or shrank and the observer has not run)', () => {
    expect(hudBottomSettled('48px', 70.5)).toBe(false);
    expect(hudBottomSettled('0px', 48)).toBe(false);
  });
  it('holds on a build that never publishes it, so the base take completes', () => {
    expect(hudBottomSettled('', 48)).toBe(true);
    expect(hudBottomSettled('', 0)).toBe(true);
  });
});
