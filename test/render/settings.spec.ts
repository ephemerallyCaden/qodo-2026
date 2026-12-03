// The accessibility settings (docs/features/accessibility-settings.md S1–S12), on the built demo (dist/demo, which
// global-setup.ts builds) opened as demo.spec.ts opens it: every request answered from dist/demo, any other origin
// refused and failing the test. The demo has the product's HUD, panels and live mode, plus the title card, so one
// site covers the gear, the O key and the title card's link. It drives the dialog by keyboard and pointer and
// measures the page's own layout and computed styles. The dialog is the human's mockup B (2026-12-03): the whole window,
// a sidebar of tabs and one pane of controls, labels only; it hides the map, so a check of the map shuts it first.
import { expect, test } from '@playwright/test';
import { UI_COLOURS } from '../../web/src/ui/colours.js';
import { DEFAULT_PREFS, PREFS_KEY } from '../../web/src/ui/prefs.js';
import { box, dialog, focusedIn, inSettings, moves, openSettings, play, rgb, style, tab, VIEWPORTS, visit } from './settings-helpers.js';

test.describe('accessibility settings', () => {
  test('the title card link opens the dialog before Play without starting the demo; Esc shuts it and focus goes back to the link', async ({ page }) => {
    const v = await visit(page);
    await expect(page.getByRole('button', { name: 'Play' })).toBeFocused();
    const link = page.getByRole('button', { name: 'accessibility settings', exact: true });
    await expect(link).toBeVisible();
    await link.click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toHaveAttribute('aria-modal', 'true');
    expect(await focusedIn(page, '#settings'), 'focus moved into the dialog').toBe(true);
    await expect(page.locator('#demo-title'), 'the demo did not start').toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(link).toBeFocused();
    await expect(page.locator('#demo-title')).toBeVisible();
    await expect(page.locator('#demo-badge')).toBeHidden();
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('keyboard: the gear opens it, Tab and Shift+Tab stay inside, Done returns focus to the gear; O on the map opens it and Esc returns to the map', async ({ page }) => {
    const v = await visit(page);
    await play(page);
    const gear = page.getByRole('button', { name: 'Accessibility settings', exact: true });
    await gear.focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('tab', { name: 'Reading' }), 'focus on the open tab').toBeFocused();
    const stops = await page.locator('#settings').evaluate((d) => d.querySelectorAll('button, input:not([type=radio]), fieldset').length);
    for (let i = 0; i < stops + 4; i++) {
      await page.keyboard.press('Tab');
      expect(await focusedIn(page, '#settings'), `Tab ${i + 1} stays in the dialog`).toBe(true);
    }
    for (let i = 0; i < stops + 4; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await focusedIn(page, '#settings'), `Shift+Tab ${i + 1} stays in the dialog`).toBe(true);
    }
    await dialog(page).getByRole('button', { name: 'Done', exact: true }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(gear).toBeFocused();

    // O is a key of the map's: it opens the dialog only while the map has the keyboard, so see that it does (no tour
    // card holding it, the map not inert) before pressing it
    await expect(page.locator('#tour')).toBeHidden();
    await page.locator('#view').focus();
    await expect(page.locator('#view')).toBeFocused();
    await page.keyboard.press('o');
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(page.locator('#view')).toBeFocused();
    expect(v.errors).toEqual([]);
  });

  test('focus moved before the dialog\'s close event lands stays where it was moved (#440 CI: O went to the gear)', async ({ page }) => {
    // the browser gives focus back to the opener as the dialog shuts; the close event comes a task later, and on a
    // busy page it can come after the reader (or a test) has moved focus on, so it must not pull focus back again
    const v = await visit(page);
    await play(page);
    await openSettings(page);
    const where = await page.evaluate(async () => {
      const d = document.getElementById('settings') as HTMLDialogElement;
      const closed = new Promise((r) => d.addEventListener('close', r, { once: true }));
      d.close();
      document.getElementById('view')!.focus(); // before the close event's task (about 46 ms later on this busy page)
      await closed;
      await new Promise((r) => setTimeout(r, 0)); // and the dialog's own close handler, which runs before this one's
      return document.activeElement?.id;
    });
    expect(where, 'the map keeps the keyboard').toBe('view');
    await page.keyboard.press('o');
    await expect(dialog(page), 'so O opens the settings').toBeVisible();
    expect(v.errors).toEqual([]);
  });

  test('the shortcut list names every key the map answers, from the view\'s own table, and the O key', async ({ page }) => {
    await visit(page);
    await page.getByRole('button', { name: 'accessibility settings', exact: true }).click();
    await tab(page, 'Keys');
    await expect(dialog(page).locator('table.keys')).toBeVisible();
    const rows = await dialog(page).locator('table.keys tbody tr').evaluateAll((trs) => trs.map((tr) => tr.textContent ?? ''));
    for (const want of ['W or ↑fly forward', '] or Nfocus the next planet', 'Escback to free flight', 'Home or Hback to the start view', 'Oopen these accessibility settings']) {
      expect(rows, `a row "${want}"`).toContain(want);
    }
  });

  test('the tabs go by arrow keys, round the ends and to Home and End; each shows only its own pane, and Tab goes from the tab into it', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    const tabs = dialog(page).getByRole('tablist', { name: 'Settings' }).getByRole('tab');
    await expect(tabs).toHaveText(['Reading', 'Motion', 'Controls', 'Screen reader', 'Keys']);
    const open = async (name: string) => {
      const t = dialog(page).getByRole('tab', { name, exact: true });
      await expect(t).toBeFocused();
      await expect(t).toHaveAttribute('aria-selected', 'true');
      await expect(dialog(page).getByRole('tabpanel'), `only ${name}'s pane`).toHaveCount(1);
      await expect(dialog(page).getByRole('tabpanel', { name, exact: true })).toBeVisible();
      expect(await tabs.evaluateAll((ts) => ts.map((t) => (t as HTMLElement).tabIndex)), 'one tab in the Tab order').toEqual(
        await tabs.evaluateAll((ts) => ts.map((t) => (t.getAttribute('aria-selected') === 'true' ? 0 : -1))));
    };
    await open('Reading');
    await page.keyboard.press('ArrowDown');
    await open('Motion');
    await page.keyboard.press('ArrowRight');
    await open('Controls');
    await page.keyboard.press('ArrowUp');
    await open('Motion');
    await page.keyboard.press('End');
    await open('Keys');
    await page.keyboard.press('ArrowDown');
    await open('Reading');
    await page.keyboard.press('ArrowUp');
    await open('Keys');
    await page.keyboard.press('Home');
    await open('Reading');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await expect(dialog(page).getByRole('checkbox', { name: 'Reduce motion' }), 'Tab: into the pane').toBeFocused();
    await page.keyboard.press('Space');
    await expect(dialog(page).getByRole('checkbox', { name: 'Reduce motion' }), 'Space sets it').toBeChecked();
    expect(v.errors).toEqual([]);
  });

  test('every option is reachable, by pointer in its pane and by keyboard from its tab', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    const panes: Record<string, string[]> = {
      Reading: ['Font', 'Text size', 'Spacing', 'High contrast', 'Pixel size'],
      Motion: ['Reduce motion', 'Pause animation', 'No flashes'],
      Controls: ['Camera speed', 'Click-only mode'],
      'Screen reader': ['Map description', 'Announce changes'],
    };
    const radios: Record<string, string[]> = {
      Font: ['pixel', 'OpenDyslexic', 'Plain'], 'Text size': ['100%', '150%', '200%'], Spacing: ['Normal', 'Wide'],
      'Camera speed': ['0.5×', '0.75×', '1×', '1.5×', '2×'], 'Map description': ['Brief', 'Full'],
    };
    for (const [pane, names] of Object.entries(panes)) {
      await tab(page, pane);
      const panel = dialog(page).getByRole('tabpanel', { name: pane, exact: true });
      // by keyboard: Tab from the tab goes through each control of the pane in order, a radio group once, then Reset
      await dialog(page).getByRole('tab', { name: pane, exact: true }).focus();
      const reached: string[] = [];
      for (let i = 0; i < names.length; i++) {
        await page.keyboard.press('Tab');
        reached.push(await page.evaluate(() => {
          const a = document.activeElement as HTMLInputElement;
          if (a.type === 'radio') return a.closest('fieldset')!.querySelector('legend')!.textContent!;
          const by = a.getAttribute('aria-labelledby');
          return by ? document.getElementById(by)!.textContent! : a.closest('label')!.querySelector('.label')!.textContent!;
        }));
      }
      expect(reached, `${pane}: each control by Tab`).toEqual(names);
      await page.keyboard.press('Tab');
      await expect(dialog(page).getByRole('button', { name: 'Reset', exact: true }), `${pane}: then Reset`).toBeFocused();
      // by pointer: every choice is a visible target at least 44 px tall
      for (const name of names) {
        const options = radios[name];
        const controls = options
          ? options.map((o) => panel.getByRole('group', { name, exact: true }).getByRole('radio', { name: o, exact: true }))
          : [panel.getByRole(name === 'Pixel size' ? 'slider' : 'checkbox', { name, exact: true })];
        for (const c of controls) {
          await expect(c, `${pane}: ${name}`).toBeVisible();
          expect((await c.boundingBox())!.height, `${pane}: ${name}, a 44 px target`).toBeGreaterThanOrEqual(44);
        }
      }
    }
    await tab(page, 'Keys');
    await expect(dialog(page).locator('table.keys')).toBeVisible();
    expect(v.errors).toEqual([]);
  });

  test('every pane fits 1280x720 at 100% with no scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await visit(page);
    await openSettings(page);
    for (const pane of ['Reading', 'Motion', 'Controls', 'Screen reader', 'Keys']) {
      await tab(page, pane);
      const s = await page.locator('#settings .panes').evaluate((e) => ({ scroll: e.scrollHeight, client: e.clientHeight }));
      expect(s.scroll, `${pane}: no scrolling`).toBeLessThanOrEqual(s.client);
    }
  });

  for (const [W, H] of VIEWPORTS) {
    test(`it fills the window in every text size at ${W}x${H}; only the pane scrolls, and the sidebar and Done stay put`, async ({ page }) => {
      await page.setViewportSize({ width: W, height: H });
      await visit(page);
      await play(page);
      for (const font of ['pixel', 'OpenDyslexic']) {
        for (const size of ['100%', '150%', '200%']) {
          await openSettings(page);
          await dialog(page).getByRole('radio', { name: font, exact: true }).check();
          await dialog(page).getByRole('radio', { name: size }).check();
          const d = await box(page, '#settings');
          expect([d.x, d.y, d.w, d.h], `${font} ${size}: the whole window`).toEqual([0, 0, W, H]);
          for (const sel of ['#settings .side', '#settings .done', '#settings .reset']) {
            const b = await box(page, sel);
            expect(b.x >= 0 && b.y >= 0 && b.right <= W && b.bottom <= H, `${font} ${size}: ${sel} in the window`).toBe(true);
          }
          const sideways = await page.locator('#settings').evaluate((e) => [e, ...e.querySelectorAll('.panes, .side')].map((x) => x.scrollWidth - x.clientWidth));
          expect(Math.max(...sideways), `${font} ${size}: nothing sticks out sideways`).toBeLessThanOrEqual(0);
          // the pane scrolls; the sidebar and Done don't move with it
          const done = await box(page, '#settings .done'), side = await box(page, '#settings .side');
          await page.locator('#settings .panes').evaluate((e) => e.scrollTo(0, e.scrollHeight));
          expect(await box(page, '#settings .done'), `${font} ${size}: Done stays put`).toEqual(done);
          expect(await box(page, '#settings .side'), `${font} ${size}: the sidebar stays put`).toEqual(side);
          await page.keyboard.press('Escape');
        }
      }
    });
  }

  test('the font option: each choice drawn in its own face, and choosing one restyles the title card at once (S3 S4)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    const radios = dialog(page).getByRole('group', { name: 'Font' }).getByRole('radio');
    await expect(radios).toHaveCount(3);
    await expect(dialog(page).getByRole('radio', { name: 'pixel', exact: true })).toBeChecked();
    expect(await dialog(page).locator('.face.pixel canvas').count(), 'pixel: its name in the bitmap font').toBe(1);
    expect(await style(page, '#settings .face.dyslexic', 'font-family')).toMatch(/^"?OpenDyslexic"?,/);
    expect(await style(page, '#settings .face.plain', 'font-family')).toMatch(/^system-ui,/);
    expect(await page.$eval('#settings .done', (e) => e.querySelector('canvas.bitmap') !== null), 'Done in the bitmap font').toBe(true);
    await dialog(page).getByRole('radio', { name: 'OpenDyslexic' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-font', 'dyslexic');
    expect(await style(page, '#demo-pitch', 'font-family'), 'the title beside it, at once').toMatch(/^"?OpenDyslexic"?,/);
    expect(await dialog(page).locator('.face.pixel canvas').count(), 'the pixel option stays pixel').toBe(1);
    expect(await style(page, '#settings legend', 'font-family'), 'the dialog itself').toMatch(/^"?OpenDyslexic"?,/);
    await expect(dialog(page).getByRole('button', { name: 'Done', exact: true }), 'Done, real text in a reading font').toHaveText('Done');
    expect(await style(page, '#settings .preview .line', 'font-family'), 'the preview').toMatch(/^"?OpenDyslexic"?,/);
    await dialog(page).getByRole('radio', { name: 'pixel', exact: true }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-font', /./);
    expect(v.offsite).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  test('text size, spacing and high contrast each show at once on the HUD, the panels and the title card (S3 S5 S6 S7)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    // before Play: the title beside the dialog, all bitmap text (the hero has no DOM prose since variation A)
    // the pitch's place on the title's pixel layer (demo/title.ts, title-logo W4), its mark's height
    // one $eval, so a repaint (the still drawn after the dialog opened) can't swap the slot between finding and measuring it
    const pitch = () => page.$eval('#demo-pitch .title-slot', (s) => s.getBoundingClientRect().height);
    // polled too, as after the change below: a read while the title swaps its slot finds the old one detached, 0 px
    // high (CI on #440, d88c0b98), and a drawn pitch is never 0 px
    let pitch100 = 0;
    await expect.poll(async () => (pitch100 = await pitch()), { message: 'the bitmap pitch at 100%, drawn' }).toBeGreaterThan(0);
    const slot = () => page.$eval('#demo-pitch .title-slot', (s) => (s as HTMLElement).style.height);
    const slot100 = await slot();
    await dialog(page).getByRole('radio', { name: '200%' }).check();
    // polled: the title rebuilds its slots from a ResizeObserver after the change, so a read in between can find the
    // slot it just replaced, detached, 0 px high (a first run on CI and here, #300)
    await expect.poll(pitch, { message: 'the bitmap pitch, in whole pixels' }).toBe(2 * pitch100);
    await dialog(page).getByRole('radio', { name: '100%' }).check();
    // spacing: the dialog's own prose (the title's prose went with variation A)
    expect(await style(page, '#settings', 'letter-spacing')).toBe('normal');
    await dialog(page).getByRole('radio', { name: 'wide' }).check();
    expect(parseFloat(await style(page, '#settings', 'letter-spacing'))).toBeCloseTo(2.64, 1); // 0.12em of the dialog's 22px
    expect(parseFloat(await style(page, '#settings', 'line-height'))).toBeCloseTo(39.6, 0); // 1.8 × 22px
    await dialog(page).getByRole('radio', { name: 'normal' }).check();
    await page.keyboard.press('Escape');
    await play(page);

    // the HUD's bitmap scale, which the gear follows (the pixels label that showed it is in the settings now)
    const hudText = () => page.locator('#settings-open canvas.icon').evaluate((c) => (c as HTMLCanvasElement).height);
    const hud100 = await hudText(), counts100 = await style(page, '#drones-hud', 'font-size');
    expect(counts100).toBe('12px');
    await openSettings(page);
    await dialog(page).getByRole('radio', { name: '150%' }).check();
    expect(await style(page, '#drones-hud', 'font-size')).toBe('18px');
    // map chrome C draws the gear at the HUD's body scale (hud.ts bodyPx, 1.5x rounded), so it grows in whole icon pixels
    await expect.poll(hudText, { message: 'the HUD\'s gear, bigger' }).toBeGreaterThan(hud100);
    expect((await hudText()) % 11, 'in whole pixels of its 11-row icon').toBe(0);
    expect(await slot(), 'the title card, hidden after Play, is not laid out again (Qodo 3806008e)').toBe(slot100);
    expect(await style(page, '#settings', 'font-size'), 'the dialog too: 22 px at 100%').toBe('33px');
    expect(await style(page, '#settings .preview .line', 'font-size'), 'and its preview').toBe('33px');
    await dialog(page).getByRole('radio', { name: '100%' }).check();
    await expect.poll(hudText).toBe(hud100);

    // high contrast: the dim text in the cream, the controls' frames in the ink, a bold focus ring; the map's colours untouched
    const otherTab = '#settings [role=tab][aria-selected=false]';
    expect(await style(page, otherTab, 'color')).toBe(rgb(UI_COLOURS.dim));
    const option = '#settings .seg label:not(:has(input:checked))';
    expect(await style(page, option, 'border-top-color')).toBe(rgb(UI_COLOURS.rule));
    await dialog(page).getByRole('checkbox', { name: 'High contrast' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    expect(await style(page, otherTab, 'color')).toBe(rgb(UI_COLOURS.dimHigh));
    expect(await style(page, option, 'border-top-color')).toBe(rgb(UI_COLOURS.ink));
    expect(await style(page, '#settings .reset', 'border-top-width')).toBe('2px');
    expect(await style(page, '#panel', 'border-top-width'), 'the review panel').toBe('2px');
    expect(await style(page, '#tree-toggle', 'border-top-width'), 'the HUD\'s buttons').toBe('2px');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth), 'a bold focus outline').toBe('3px');
    await dialog(page).getByRole('checkbox', { name: 'High contrast' }).uncheck();
    await expect(page.locator('html')).not.toHaveAttribute('data-contrast', /./);
    expect(v.errors).toEqual([]);
  });

  test('the pixel size, moved here from the HUD, sets the pixel pass at once, and Reset brings back 180', async ({ page }) => {
    const v = await visit(page);
    await play(page);
    await expect(page.locator('#pixel-control'), 'not in the HUD').toHaveCount(0);
    // 1280x720: 180 rows are 320x180 upscaled 4 times; 240 rows are 426x240, 3 times
    const canvas = () => page.locator('#view').evaluate((c) => [(c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height]);
    expect(await canvas()).toEqual([1280, 720]);
    await openSettings(page);
    const slider = dialog(page).getByRole('slider', { name: 'Pixel size', exact: true });
    await expect(slider).toHaveValue('180');
    await slider.fill('240');
    await expect.poll(canvas, { message: 'the pixel pass at 240 rows' }).toEqual([1278, 720]);
    await expect(dialog(page).locator('.slide .value')).toHaveText('240');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveValue('241');
    await dialog(page).getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(slider).toHaveValue('180');
    await expect.poll(canvas).toEqual([1280, 720]);
    expect(v.errors).toEqual([]);
  });

  test('high contrast leaves the map\'s own pixels as they were (S7)', async ({ page }) => {
    await visit(page);
    await play(page);
    await inSettings(page, 'Motion', () => dialog(page).getByRole('checkbox', { name: 'Pause animation' }).check()); // a still map to compare
    await page.waitForTimeout(300);
    const region = { x: 16, y: 300, width: 400, height: 300 }; // the map's left, under no panel or HUD
    const before = await page.screenshot({ clip: region });
    await inSettings(page, 'Reading', () => dialog(page).getByRole('checkbox', { name: 'High contrast' }).check());
    await page.waitForTimeout(300);
    expect((await page.screenshot({ clip: region })).equals(before), 'the map is unchanged').toBe(true);
  });

  test('motion: pause and reduce motion hold the map still, no flashes keeps it moving, and each undoes (S8)', async ({ page }) => {
    const v = await visit(page);
    await play(page);
    expect(await moves(page), 'the map moves by default').toBe(true);
    const motion = (name: string, on: boolean) => inSettings(page, 'Motion', async () => {
      const c = dialog(page).getByRole('checkbox', { name, exact: true });
      if (name === 'Reduce motion' && on) await expect(c, 'it follows the system: off here').not.toBeChecked();
      await (on ? c.check() : c.uncheck());
    });
    await motion('Pause animation', true);
    expect(await moves(page), 'paused').toBe(false);
    await motion('Pause animation', false);
    expect(await moves(page), 'running again').toBe(true);
    await motion('Reduce motion', true);
    expect(await moves(page), 'reduced motion').toBe(false);
    await motion('Reduce motion', false);
    expect(await moves(page), 'reduced motion off, chosen over the system').toBe(true);
    await motion('No flashes', true);
    expect(await moves(page), 'no flashes: everything else keeps moving').toBe(true);
    expect(v.errors).toEqual([]);
  });

  test('reduce motion follows the system until it is chosen, then the choice wins (S8)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit(page);
    await play(page);
    expect(await moves(page), 'the system asks for reduced motion').toBe(false);
    const reduce = dialog(page).getByRole('checkbox', { name: 'Reduce motion' });
    await inSettings(page, 'Motion', async () => {
      await expect(reduce).toBeChecked();
      await reduce.uncheck();
    });
    expect(await moves(page), 'chosen off: it wins over the system').toBe(true);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await moves(page), 'still the choice after the system changes').toBe(true);
    await inSettings(page, 'Motion', async () => {
      await dialog(page).getByRole('button', { name: 'Reset', exact: true }).click();
      await expect(reduce, 'reset: the system\'s setting again').toBeChecked();
    });
    expect(await moves(page)).toBe(false);
  });

  test('every setting is kept in the one record and is in place after a reload, before Play; reset brings back the defaults (S11)', async ({ page }) => {
    const v = await visit(page);
    await openSettings(page);
    await dialog(page).getByRole('radio', { name: 'plain' }).check();
    await dialog(page).getByRole('radio', { name: '150%' }).check();
    await dialog(page).getByRole('radio', { name: 'wide' }).check();
    await dialog(page).getByRole('checkbox', { name: 'High contrast' }).check();
    await tab(page, 'Motion');
    await dialog(page).getByRole('checkbox', { name: 'Reduce motion' }).check();
    await dialog(page).getByRole('checkbox', { name: 'Pause animation' }).check();
    await dialog(page).getByRole('checkbox', { name: 'No flashes' }).check();
    const kept = { v: 1, ...DEFAULT_PREFS, font: 'plain', textSize: '150', spacing: 'wide', contrast: 'high', reduceMotion: true, pauseAnimation: true, noFlashes: true };
    expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), PREFS_KEY))!)).toEqual(kept);
    expect(await page.evaluate(() => Object.keys(localStorage)), 'one namespaced record').toEqual([PREFS_KEY]);
    await page.reload();
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toEqual({ font: 'plain', textSize: '150', spacing: 'wide', contrast: 'high' });
    // the pitch in the font, before Play: FONT_HEIGHT × data-px 4 × 150%'s whole-pixel step (6 of 4), so 36 px
    expect(await style(page, '#demo-pitch', 'font-size'), 'the title in its size before Play').toBe('36px');
    await openSettings(page);
    await tab(page, 'Reading');
    for (const name of ['Plain', '150%', 'Wide']) await expect(dialog(page).getByRole('radio', { name, exact: true })).toBeChecked();
    await expect(dialog(page).getByRole('checkbox', { name: 'High contrast' })).toBeChecked();
    await tab(page, 'Motion');
    for (const name of ['Reduce motion', 'Pause animation', 'No flashes']) await expect(dialog(page).getByRole('checkbox', { name })).toBeChecked();
    await tab(page, 'Reading');
    await dialog(page).getByRole('button', { name: 'Reset', exact: true }).click();
    // back to the demo's own defaults: the plain font (DEMO_PREFS), not the record's pixel this spec seeded
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset })), 'the page as a first visit has it').toEqual({ font: 'plain' });
    await expect(dialog(page).getByRole('radio', { name: 'Plain', exact: true })).toBeChecked();
    await expect(dialog(page).getByRole('radio', { name: '100%' })).toBeChecked();
    expect(v.errors).toEqual([]);
  });

  test('a record that is not one, or storage that is blocked, gives the defaults without an error; a change still applies to the page and says it is not kept (S11)', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, '{"v":1,"textSize":"999","contrast":"high","spacing":7}'), PREFS_KEY);
    let v = await visit(page);
    expect(await page.evaluate(() => ({ ...document.documentElement.dataset })), 'the bad keys fall back (the font to the demo\'s plain); the good one applies').toEqual({ font: 'plain', contrast: 'high' });
    expect(v.errors).toEqual([]);

    const blocked = await page.context().newPage();
    await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }));
    v = await visit(blocked);
    expect(await blocked.evaluate(() => ({ ...document.documentElement.dataset })), 'the demo\'s defaults').toEqual({ font: 'plain' });
    await openSettings(blocked);
    await dialog(blocked).getByRole('radio', { name: '200%' }).check();
    await expect(blocked.locator('html')).toHaveAttribute('data-text-size', '200');
    await expect(dialog(blocked).getByRole('status')).toContainText('for this page only');
    expect(v.errors).toEqual([]);
    await blocked.close();
  });
});
