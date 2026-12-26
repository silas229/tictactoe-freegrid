import { test, expect } from '@playwright/test';
import { resolve, extname } from 'node:path';

test('the static build works at a repository subpath and plays without network', async ({ page, context }) => {
  const errors = [];
  const unexpectedRequests = [];
  const prefix = '/free-grid/';
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
  };
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:5173' ||
        !url.pathname.startsWith(prefix)) {
      unexpectedRequests.push(url.href);
      await route.abort();
      return;
    }
    const file = url.pathname.slice(prefix.length) || 'index.html';
    if (file.split('/').includes('..')) throw new Error('Unexpected asset path.');
    await route.fulfill({
      path: resolve('dist', file),
      contentType: mime[extname(file)] || 'application/octet-stream',
    });
  });
  await page.goto(`http://127.0.0.1:5173${prefix}`);
  await expect(page.locator('[data-move="start"]')).toHaveCount(1);
  expect(unexpectedRequests).toEqual([]);
  await page.unrouteAll({ behavior: 'wait' });
  await context.setOffline(true);
  const laterRequests = [];
  page.on('request', request => laterRequests.push(request.url()));
  await page.locator('#board').focus();
  for (let index = 0; index < 3; index++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-stone]')).toHaveCount(index + 1);
  }
  expect(laterRequests).toEqual([]);
  expect(errors).toEqual([]);
});
