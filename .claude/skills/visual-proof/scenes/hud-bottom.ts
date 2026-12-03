// When a take's page has the HUD's bottom edge published (--hud-bottom, ui/hud.ts), for the settings scene's settle.
// No DOM here: the scene reads the page, and test/visual-proof checks the rule.

/**
 * Whether the page's `--hud-bottom` (as published, trimmed) is the HUD's bottom edge now (CSS px). A build that never
 * publishes it (one from before #250, or without a HUD) has none to wait for: unset counts as settled, so a take of
 * such a base still completes (Qodo 8329c40f). One that does publishes it as soon as its HUD shows (ui/hud.ts show()).
 */
export function hudBottomSettled(published: string, bottom: number): boolean {
  return published === '' || published === `${Math.ceil(bottom)}px`;
}
