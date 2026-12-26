import { test, expect } from '@playwright/test';
import { serveBuild } from './serve-build.js';
import { playWithKeyboard } from './helpers.js';

let host;
test.beforeAll(async () => { host = await serveBuild(); });
test.afterAll(async () => { await host.close(); });

test('the hosted build provides a subpath-safe installable manifest and PNG icons', async ({ page }) => {
  await page.goto(host.url);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', './manifest.webmanifest');
  const response = await page.request.get(new URL('manifest.webmanifest', host.url).href);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('application/manifest+json');
  const manifest = await response.json();
  expect(manifest).toMatchObject({ start_url: './', scope: './', id: './', display: 'standalone' });
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(icon => icon.sizes === `${size}x${size}`);
    expect(icon).toBeTruthy();
    const response = await page.request.get(new URL(icon.src, host.url).href);
    expect(response.ok()).toBe(true);
    const png = await response.body();
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }
  expect(manifest.icons.some(icon => icon.purpose?.includes('maskable'))).toBe(true);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', './apple-touch-icon.png');
});

test('the installed shell reloads and starts new games offline in both modes', async ({ page, context }) => {
  const old = `free-grid:${host.url}:old`;
  const other = `free-grid:${host.url}other/:old`;
  await page.route(host.url + '?prepare', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><title>Cache setup</title>',
  }));
  await page.goto(host.url + '?prepare');
  await page.evaluate(names => Promise.all(names.map(name => caches.open(name))), [old, other]);
  await page.unrouteAll({ behavior: 'wait' });
  await page.goto(host.url + '?angles=free');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
    }
  });
  const names = await page.evaluate(() => caches.keys());
  expect(names).not.toContain(old);
  expect(names).toContain(other);
  expect(names.some(name => name.startsWith(`free-grid:${host.url}:`) && /:[a-f0-9]{16}$/.test(name))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await playWithKeyboard(page, ['start', 'opening-0']);
  await expect(page.locator('[data-move]')).toHaveCount(57);
  const fresh = await context.newPage();
  await fresh.goto(host.url);
  await playWithKeyboard(fresh, ['start', 'opening-0']);
  await expect(fresh.locator('[data-move]')).toHaveCount(37);
  await expect(fresh.locator('#error')).toBeHidden();
});
