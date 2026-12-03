// The journey's own guards (Qodo PR256 2c6b344c), offline: a request to another origin is stopped before it
// leaves the browser, not only noticed afterwards, and the data the check reads can only come from the site.
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import { dataUrl, firstPlanet, open } from '../__checks__/journey';

const SITE = 'http://site.commet.test/qodo-2026/';

test('a request to another origin never leaves the page, and is recorded', async ({ page }) => {
  let reached = false;
  // the "network": the site's page asks another origin for something as it loads
  await page.context().route('http://site.commet.test/**', (r) => r.fulfill({ contentType: 'text/html',
    body: '<!doctype html><title>site</title><script>fetch("http://elsewhere.commet.test/beacon").catch(() => {});</script>' }));
  await page.context().route('http://elsewhere.commet.test/**', (r) => { reached = true; return r.fulfill({ body: 'reached' }); });
  const v = await open(page, SITE);
  await expect.poll(() => v.offsite).toEqual(['http://elsewhere.commet.test']);
  expect(reached, 'the off-site request was sent').toBe(false);
});

test('the data the check reads is a plain JSON file of the site itself', () => {
  expect(dataUrl('manifest.json', SITE)).toBe('http://site.commet.test/qodo-2026/data/manifest.json');
  expect(dataUrl('showcase.layout.json', SITE)).toBe('http://site.commet.test/qodo-2026/data/showcase.layout.json');
  for (const file of ['https://elsewhere.commet.test/layout.json', '//elsewhere.commet.test/layout.json', '../layout.json', 'sub/layout.json', 'layout.js', '']) {
    expect(() => dataUrl(file, SITE), file).toThrow(/plain \.json file of the site/);
  }
});

/** A throwaway site on loopback for the data fetch, which Playwright's page routes never see. */
async function serve(handler: RequestListener): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  return { url, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

test('the data fetch never follows a redirect: off the site it is never sent, and the check fails naming where it pointed (#346)', async ({ page }) => {
  let reached = 0;
  const elsewhere = await serve((_req, res) => {
    reached++;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ routes: { '/api/layout': 'layout.json' }, planets: [{ path: 'elsewhere', surface: { settlements: [] } }] }));
  });
  const site = await serve((req, res) => {
    res.writeHead(302, { location: `${elsewhere.url}${req.url?.slice(1) ?? ''}` });
    res.end();
  });
  try {
    const failed = await firstPlanet(page, `${site.url}qodo-2026/`).then(() => null, (e: unknown) => String(e));
    expect(failed).toContain('data/manifest.json: redirected to ');
    expect(failed).toContain(`${new URL(elsewhere.url).origin}, never followed`);
    expect(reached, 'requests that reached the other origin').toBe(0);
  } finally {
    await site.close();
    await elsewhere.close();
  }
});
