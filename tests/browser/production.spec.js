import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { copyFile, mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { serveBuild } from './serve-build.js';

for (const [angles, moves] of [['', 37], ['?angles=45', 37], ['?angles=free', 57]]) {
  test(`the standalone HTML opens from an isolated folder without a server or network${angles ? ` (${angles})` : ''}`, async ({ page, context }) => {
    const directory = await mkdtemp(resolve(tmpdir(), 'free-grid-'));
    const file = resolve(directory, 'index.html');
    try {
      await copyFile(resolve('dist/index.html'), file);
      const url = pathToFileURL(file).href + angles;
      const errors = [];
      const externalRequests = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => {
        if (request.url() !== url && !request.url().startsWith('data:')) {
          externalRequests.push(request.url());
        }
      });
      await context.setOffline(true);
      await page.goto(url);
      await expect(page.locator('script[src], link[rel="stylesheet"]')).toHaveCount(0);
      await expect(page.locator('[data-move="start"]')).toHaveCount(1);
      await page.locator('#board').focus();
      for (let index = 0; index < 3; index++) {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await expect(page.locator('[data-stone]')).toHaveCount(index + 1);
        if (index === 1) {
          await expect(page.locator('[data-move]')).toHaveCount(moves);
        }
      }
      page.once('dialog', dialog => dialog.accept());
      await page.getByRole('tab', { name: 'Bot', exact: true }).click();
      await page.getByLabel('Level', { exact: true }).selectOption('hard');
      await page.locator('#board').focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-stone="X"]')).toHaveCount(1);
      await expect(page.locator('[data-stone="O"]')).toHaveCount(1);
      await expect(page.locator('#status')).toHaveText('X to move');
      expect(externalRequests).toEqual([]);
      expect(errors).toEqual([]);
    } finally {
      await unlink(file);
      await rmdir(directory);
    }
  });
}

test('the static build works at a repository subpath and plays without network', async ({ page, context }) => {
  const host = await serveBuild();
  try {
    const errors = [];
    const unexpectedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (!request.url().startsWith(host.url) && !request.url().startsWith('data:')) {
        unexpectedRequests.push(request.url());
      }
    });
    await page.goto(host.url);
    await expect(page.locator('[data-move="start"]')).toHaveCount(1);
    await expect(page).toHaveTitle(/without limits/i);
    const socialImage = page.locator('meta[property="og:image"]');
    await expect(socialImage).toHaveAttribute('content', /^https:\/\/.+\/social-preview\.png$/);
    const imageUrl = await socialImage.getAttribute('content');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(imageUrl).toBe(new URL('social-preview.png', canonical).href);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', imageUrl);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    const image = await page.evaluate(async file => {
      const response = await fetch(file);
      if (!response.ok) throw new Error('The social preview image is missing from the build.');
      const data = new DataView(await response.arrayBuffer());
      return {
        type: response.headers.get('content-type'),
        width: data.getUint32(16),
        height: data.getUint32(20),
      };
    }, new URL(imageUrl).pathname.split('/').at(-1));
    expect(image).toEqual({ type: 'image/png', width: 1280, height: 640 });
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', String(image.width));
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', String(image.height));
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    expect(unexpectedRequests).toEqual([]);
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
    await expect(page.locator('#error')).toBeHidden();
  } finally {
    await host.close();
  }
});
