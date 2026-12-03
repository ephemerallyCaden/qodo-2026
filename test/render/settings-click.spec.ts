// Click-only mode in the accessibility settings (accessibility-settings.md T3), on the built demo: on, the HUD shows a
// button for every key of the map, each doing what its key does (a planet focused, free flight, the camera flying
// while one is held), the key-only help line goes, and the review panel stays under the taller HUD.
import { expect, test } from '@playwright/test';
import { box, dialog, openSettings, play, visit } from './settings-helpers.js';

test('click-only mode gives every key of the map a button and hides the key hints (T3)', async ({ page }) => {
  const v = await visit(page);
  await play(page);
  await expect(page.locator('#click-bar')).toBeHidden();
  /** Label canvas pixels drawn in its bottom left, where the help line is. */
  const helpInk = () => page.$eval('#labels', (c) => {
    const cv = c as HTMLCanvasElement, h = Math.round(cv.height * 0.06);
    const d = cv.getContext('2d')!.getImageData(0, cv.height - h, Math.round(cv.width * 0.45), h).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
    return n;
  });
  const before = await helpInk();
  expect(before, 'the help line, bottom left').toBeGreaterThan(0);
  await openSettings(page);
  await dialog(page).getByRole('checkbox', { name: 'Pause all animation' }).check(); // a still map: only the buttons move it
  await dialog(page).getByRole('checkbox', { name: 'Click-only mode' }).check();
  await page.keyboard.press('Escape');
  const bar = page.getByRole('group', { name: 'Map controls: a button for every key' });
  await expect(bar).toBeVisible();
  for (const name of ['focus the next planet', 'focus the previous planet', 'back to the start view', 'back to free flight', 'fly forward', 'fly back', 'fly left', 'fly right', 'rise', 'fall']) {
    await expect(bar.getByRole('button', { name, exact: true }), name).toBeVisible();
  }
  await expect.poll(helpInk, { message: 'the key hints are gone' }).toBeLessThan(before);
  const hidden = await helpInk();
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
  await expect.poll(async () => (await box(page, '#panel')).y - (await box(page, '#hud')).bottom, { message: 'the review panel stays under the taller HUD' }).toBeGreaterThanOrEqual(0);
  await openSettings(page);
  await dialog(page).getByRole('checkbox', { name: 'Click-only mode' }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.locator('#click-bar')).toBeHidden();
  await expect.poll(helpInk, { message: 'the help line is back' }).toBeGreaterThan(hidden);
  expect(v.errors).toEqual([]);
});
