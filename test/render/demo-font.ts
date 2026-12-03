// The demo starts in the plain font (the human, 2026-12-03; web/src/demo/main.ts DEMO_PREFS), and the product in
// pixel. The demo specs that test the bitmap font and the title's grid seed the record's font as pixel first, keeping
// what they test; a record a test wrote itself (another font, a bad record) is left as it is, and so is storage that
// refuses access.
import type { Page } from '@playwright/test';
import { PREFS_KEY } from '../../web/src/ui/prefs.js';

/** Before the page's own scripts on every load: `font: 'pixel'` when there is no record yet. */
export async function seedPixelFont(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({ v: 1, font: 'pixel' }));
    } catch {
      // blocked storage: the test is about that page's defaults
    }
  }, PREFS_KEY);
}
