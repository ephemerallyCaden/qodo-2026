// Click-only mode in the accessibility settings (accessibility-settings.md T3), on the built demo: on, the HUD shows a
// button for every key of the map, each doing what its key does (a planet focused, free flight, the camera flying
// while one is held), the key-only hints go, and the review panel stays under the taller HUD. Since map chrome C (#440)
// the map draws no key-hint line in either mode (main.ts, demo/main.ts: the keys button shows the list), so the
// key-only hint click-only mode hides is the keys button, `#keys-toggle` (ui/chrome.css), and the review panel starts
// closed until the corner HUD's count opens it.
import { expect, test } from '@playwright/test';
import { openReview } from './harness.js';
import { box, dialog, inSettings, play, visit } from './settings-helpers.js';

test('click-only mode gives every key of the map a button and hides the key hints (T3)', async ({ page }) => {
  const v = await visit(page);
  await play(page);
  await expect(page.locator('#click-bar')).toBeHidden();
  const keys = page.locator('#keys-toggle');
  await expect(keys, 'the keys button, a key-only hint').toBeVisible();
  await inSettings(page, 'Motion', () => dialog(page).getByRole('checkbox', { name: 'Pause animation' }).check()); // a still map: only the buttons move it
  await inSettings(page, 'Controls', () => dialog(page).getByRole('checkbox', { name: 'Click-only mode' }).check());
  const bar = page.getByRole('group', { name: 'Map controls: a button for every key' });
  await expect(bar).toBeVisible();
  for (const name of ['focus the next planet', 'focus the previous planet', 'back to the start view', 'back to free flight', 'fly forward', 'fly back', 'fly left', 'fly right', 'rise', 'fall']) {
    await expect(bar.getByRole('button', { name, exact: true }), name).toBeVisible();
  }
  await expect(keys, 'the key hints are gone').toBeHidden();
  await bar.getByRole('button', { name: 'focus the next planet', exact: true }).click();
  await expect(page.locator('#status')).toContainText('focused');
  await bar.getByRole('button', { name: 'back to free flight', exact: true }).click();
  await expect(page.locator('#status')).toContainText('free flight');
  const rise = (await bar.getByRole('button', { name: 'rise', exact: true }).boundingBox())!;
  await page.waitForTimeout(300);
  const still = await page.locator('#view').screenshot({ animations: 'disabled' });
  await page.mouse.move(rise.x + rise.width / 2, rise.y + rise.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  expect((await page.locator('#view').screenshot({ animations: 'disabled' })).equals(still), 'holding rise flies the camera').toBe(false);
  // By keyboard, as a switch drives it too (Qodo c5f9d870): Space held on the focused fly button flies until it is let
  // go, and Enter held flies until focus moves on. Animation is paused, so only the camera changes the frame.
  const shot = () => page.locator('#view').screenshot({ animations: 'disabled' });
  const stopped = async (why: string) => {
    await page.waitForTimeout(400);
    const a = await shot();
    await page.waitForTimeout(400);
    expect((await shot()).equals(a), why).toBe(true);
  };
  const forward = bar.getByRole('button', { name: 'fly forward', exact: true });
  await forward.focus();
  await stopped('the camera is still before the key');
  let frame = await shot();
  await page.keyboard.down('Space');
  await page.waitForTimeout(600);
  await page.keyboard.up('Space');
  expect((await shot()).equals(frame), 'holding Space on fly forward flies the camera').toBe(false);
  await stopped('letting go of Space stops it');
  frame = await shot();
  await page.keyboard.down('Enter');
  await page.waitForTimeout(600);
  expect((await shot()).equals(frame), 'holding Enter on fly forward flies the camera').toBe(false);
  await page.keyboard.press('Tab'); // focus moves on while Enter is still down: the key is let go
  await expect(forward).not.toBeFocused();
  await stopped('moving focus off the button stops it');
  await page.keyboard.up('Enter');
  await openReview(page);
  await expect(page.locator('#panel')).toBeVisible();
  await expect.poll(async () => (await box(page, '#panel')).y - (await box(page, '#hud')).bottom, { message: 'the review panel stays under the taller HUD' }).toBeGreaterThanOrEqual(0);
  await inSettings(page, 'Controls', () => dialog(page).getByRole('checkbox', { name: 'Click-only mode' }).uncheck());
  await expect(page.locator('#click-bar')).toBeHidden();
  await expect(keys, 'the key hints are back').toBeVisible();
  expect(v.errors).toEqual([]);
});
