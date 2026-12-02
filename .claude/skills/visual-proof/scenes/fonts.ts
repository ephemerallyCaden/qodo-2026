// Scene fonts (docs/features/readable-fonts.md): the HUD, the review panel and the directory view in each UI font,
// under reduced motion, in a small repo of its own (three planets under src, with their files fogged, so the review
// panel lists them and offers the baseline). Three parts, each a fresh page:
// - pixel: as the view opens, the default. Before → after should show no change in pixel mode.
// - OpenDyslexic, plain: a returning reader's choice, kept in the prefs record in localStorage (`commet.prefs`,
//   web/src/ui/prefs.ts), set and the page reloaded, as on a later visit. A build without it (the base) stays pixel.
// Each part: one still with the review panel, then one with the directory view open (the HUD's files button).
import type { Scene, SceneContext, ScenePart } from '../scripts/scene.js';

const FIXTURE = {
  files: {
    'src/app/main.ts': 'export const main = () => 1;\n',
    'src/app/routes.ts': 'export const routes = [];\n',
    'src/ui/button.ts': 'export const button = "ok";\n',
    'src/ui/panel-with-a-long-name.ts': 'export const panel = 2;\n',
    'src/core/model.ts': 'export interface Model { id: string }\n',
    'README.md': '# fonts scene\n',
  },
  at: '2026-11-20T09:00:00Z',
};

/** The view's own readiness, as the take waits for it after its first load: the review panel's controls, and every font loaded. */
const ready = (s: SceneContext) => s.waitFor('the view is back, its review panel and fonts loaded', () => s.page.evaluate(() => {
  const p = document.getElementById('panel');
  return Boolean(p && !p.hidden && p.querySelector('button')) && document.fonts.status === 'loaded' && (document.getElementById('summary')?.textContent ?? '').includes('planets:');
}));

const part = (name: string, font: 'dyslexic' | 'plain' | null): ScenePart => ({
  name,
  async run(s) {
    if (font) {
      await s.page.evaluate((f) => localStorage.setItem('commet.prefs', JSON.stringify({ v: 1, font: f })), font);
      await s.page.reload();
      await ready(s);
    }
    await s.settle();
    await s.record(2);
    s.still('the HUD and the review panel');
    await s.page.click('#tree-toggle');
    await s.waitFor('the directory view lists its rows', async () => (await s.page.$$('#tree [role=treeitem]')).length > 0);
    await s.record(2);
    s.still('the directory view open');
  },
});

export const fonts: Scene = {
  name: 'fonts',
  summary: 'The HUD, the review panel and the directory view in each UI font (pixel, OpenDyslexic, plain), in a small repo of its own under reduced motion',
  fixture: FIXTURE,
  reducedMotion: true,
  parts: [part('pixel', null), part('OpenDyslexic', 'dyslexic'), part('plain', 'plain')],
};
