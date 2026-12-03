// Camera and mouse speed in the accessibility settings (accessibility-settings.md T1), on the built demo: a segmented
// control in the Controls pane (the human's mockup B; it was a slider), by keyboard, kept in the record. Its effect on
// the rig is camera-speed.test.ts's.
import { expect, test } from '@playwright/test';
import { PREFS_KEY } from '../../web/src/ui/prefs.js';
import { dialog, openSettings, tab, visit } from './settings-helpers.js';

test('the camera speed choice goes by keyboard, is kept, and resets to 1× (T1)', async ({ page }) => {
  const v = await visit(page);
  await openSettings(page);
  await tab(page, 'Controls');
  const speed = dialog(page).getByRole('group', { name: 'Camera speed', exact: true });
  const at = (name: string) => speed.getByRole('radio', { name, exact: true });
  await expect(at('1×')).toBeChecked();
  await at('1×').focus();
  await page.keyboard.press('ArrowRight');
  await expect(at('1.5×')).toBeChecked();
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY))!).cameraSpeed).toBe('1.5');
  await at('0.5×').click();
  await expect(at('0.5×')).toBeChecked();
  await dialog(page).getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(at('1×')).toBeChecked();
  expect(v.errors).toEqual([]);
});
