// Scene settings (docs/features/accessibility-settings.md): the view with every setting at its default, then the
// accessibility settings dialog open from the HUD's gear, then each tier 1 option on its own (chosen in the dialog,
// the dialog closed so the HUD and the review panel show it, then reset): OpenDyslexic, 200% text, wide spacing, high
// contrast, and the motion controls. Its own small repo under reduced motion, as the fonts scene. A build without
// the dialog (the base) has no gear: its shots are the same view at the same frames, so before → after is the
// default HUD's change and then each option's whole effect.
import type { Scene, SceneContext } from '../scripts/scene.js';
import { hudBottomSettled } from './hud-bottom.js';

const FIXTURE = {
  files: {
    'src/app/main.ts': 'export const main = () => 1;\n',
    'src/app/routes.ts': 'export const routes = [];\n',
    'src/ui/button.ts': 'export const button = "ok";\n',
    'src/ui/panel-with-a-long-name.ts': 'export const panel = 2;\n',
    'src/core/model.ts': 'export interface Model { id: string }\n',
    'README.md': '# settings scene\n',
  },
  at: '2026-11-20T09:00:00Z',
};

const GEAR = '#settings-open';

/** Opens the dialog from the gear; false on a build without it. */
async function open(s: SceneContext): Promise<boolean> {
  if ((await s.page.locator(GEAR).count()) === 0) return false;
  await s.page.click(GEAR);
  await s.waitFor('the settings dialog is open', () => s.page.locator('#settings[open]').isVisible());
  return true;
}

/** Shuts the dialog with Escape, as a reader would. */
async function shut(s: SceneContext): Promise<void> {
  await s.page.keyboard.press('Escape');
  await s.waitFor('the settings dialog is shut', async () => !(await s.page.locator('#settings[open]').count()));
}

/**
 * Waits for the page to settle after a change: its fonts loaded, and the HUD's new height in --hud-bottom (a
 * ResizeObserver sets it, on the browser's own next frame, which the take's ticks don't wait for), so the review
 * panel under it and the labels clear of it are where they'll stay. Then two ticks redraw the labels.
 */
async function settled(s: SceneContext): Promise<void> {
  await s.page.evaluate(() => document.fonts.ready);
  await s.waitFor('the review panel sits under the HUD as it is now', async () => {
    const now = await s.page.evaluate(() => ({
      bottom: Math.max(0, ...['hud', 'counts'].map((id) => { const r = document.getElementById(id)?.getBoundingClientRect(); return r && r.height > 0 ? r.bottom : 0; })),
      published: getComputedStyle(document.documentElement).getPropertyValue('--hud-bottom').trim(),
    }));
    return hudBottomSettled(now.published, now.bottom);
  });
  await s.advance(2);
}

/**
 * One option on its own: chosen in the dialog, the dialog shut (or left open, for what a still frame can't show), a
 * still, then every setting back to its default.
 */
async function option(s: SceneContext, still: string, choose: (s: SceneContext) => Promise<void>, keepOpen = false): Promise<void> {
  if (await open(s)) {
    await choose(s);
    if (!keepOpen) await shut(s);
  }
  await settled(s);
  await s.record(2);
  s.still(still);
  if (keepOpen || await open(s)) {
    if (await s.page.locator('#settings[open]').count()) {
      await s.page.getByRole('button', { name: 'Reset to defaults' }).click();
      await shut(s);
    }
  }
  await s.settle();
}

export const settings: Scene = {
  name: 'settings',
  summary: 'The view at its defaults, the accessibility settings dialog open, then each tier 1 option on its own (OpenDyslexic, 200% text, wide spacing, high contrast, motion), in a small repo of its own under reduced motion',
  fixture: FIXTURE,
  reducedMotion: true,
  async run(s) {
    await settled(s);
    await s.record(2);
    s.still('every setting at its default');
    await open(s);
    await settled(s);
    await s.record(2);
    s.still('the accessibility settings open (the gear, top right)');
    if (await s.page.locator('#settings[open]').count()) await shut(s);
    await option(s, 'font: OpenDyslexic', (x) => x.page.getByRole('radio', { name: 'OpenDyslexic' }).check());
    await option(s, 'text size: 200%', (x) => x.page.getByRole('radio', { name: '200%' }).check());
    await option(s, 'spacing: wide', (x) => x.page.getByRole('radio', { name: 'wide' }).check());
    await option(s, 'high-contrast panels and controls', (x) => x.page.getByRole('checkbox', { name: 'High-contrast panels and controls' }).check());
    // a still frame can't show motion: the dialog stays open on the three ticked (the specs measure the frames)
    await option(s, 'motion: reduce motion, pause all animation and no flashes ticked', async (x) => {
      for (const name of ['Reduce motion', 'Pause all animation', 'No flashes']) await x.page.getByRole('checkbox', { name }).check();
    }, true);
  },
};
