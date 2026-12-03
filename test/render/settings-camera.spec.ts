// Camera and mouse speed in the accessibility settings (accessibility-settings.md T1), on the built demo: the slider,
// by keyboard, says its value and is kept in the record. Its effect on the rig is camera-speed.test.ts's.
import { expect, test } from '@playwright/test';
import { PREFS_KEY } from '../../web/src/ui/prefs.js';
import { dialog, openSettings, visit } from './settings-helpers.js';

test('the camera speed slider goes by keyboard, says its value, is kept, and resets to 1× (T1)', async ({ page }) => {
  const v = await visit(page);
  await openSettings(page);
  const speed = dialog(page).getByRole('slider', { name: 'Camera and mouse speed' });
  await expect(speed).toHaveAttribute('aria-valuetext', '1×');
  await speed.focus();
  await page.keyboard.press('ArrowRight');
  await expect(speed).toHaveAttribute('aria-valuetext', '1.5×');
  await expect(dialog(page).locator('label.slide .value')).toHaveText('1.5×');
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY))!).cameraSpeed).toBe('1.5');
  await page.keyboard.press('Home');
  await expect(speed).toHaveAttribute('aria-valuetext', '0.5×');
  await dialog(page).getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(speed).toHaveAttribute('aria-valuetext', '1×');
  expect(v.errors).toEqual([]);
});
