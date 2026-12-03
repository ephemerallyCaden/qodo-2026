// Screen-reader detail in the accessibility settings (accessibility-settings.md T2), on the built demo: a brief map
// description says less than the full one (no planet list), and with announcements off the status line is still
// written but no longer a live region.
import { expect, test } from '@playwright/test';
import { dialog, inSettings, play, visit } from './settings-helpers.js';

test('a brief map description, and the status line no longer announced (T2)', async ({ page }) => {
  const v = await visit(page);
  await play(page);
  const full = await page.locator('#summary').textContent();
  expect(full).toContain('planets:');
  await expect(page.locator('#status')).toHaveAttribute('aria-live', 'polite');
  await inSettings(page, 'Screen reader', async () => {
    await dialog(page).getByRole('radio', { name: 'Brief', exact: true }).check();
    await dialog(page).getByRole('checkbox', { name: 'Announce changes' }).uncheck();
  });
  const brief = await page.locator('#summary').textContent();
  expect(brief, 'the info lines alone').not.toContain('planets:');
  expect(brief!.length).toBeLessThan(full!.length);
  await expect(page.locator('#status')).toHaveAttribute('aria-live', 'off');
  await page.locator('#view').press(']');
  await expect(page.locator('#status'), 'still written, to read').toContainText('focused');
  await inSettings(page, 'Screen reader', () => dialog(page).getByRole('button', { name: 'Reset', exact: true }).click());
  await expect(page.locator('#status')).toHaveAttribute('aria-live', 'polite');
  await expect(page.locator('#summary')).toContainText('planets:');
  expect(v.errors).toEqual([]);
});
