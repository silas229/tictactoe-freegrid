import { test, expect } from '@playwright/test';

for (const [width, bot, wraps, font] of [
  [1280, false, false],
  [640, false, false],
  [640, true, false],
  [320, false, false],
  [320, true, true],
  [320, true, true, 'Verdana'],
]) {
  test(`the player selector stays beside the title when it fits (${width}px, ${bot ? 'bot' : 'local'}${font ? `, ${font}` : ''})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    if (font) await page.addStyleTag({ content: `:root { font-family: ${font}, sans-serif; }` });
    await page.evaluate(() => document.fonts.ready);
    if (bot) await page.getByRole('tab', { name: 'Bot', exact: true }).click();
    const title = await page.getByRole('heading', { name: 'FREE GRID' }).evaluate(node => {
      const box = node.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      return { x: text.x, y: box.y, width: text.width, height: box.height };
    });
    const selector = await page.locator('#players').boundingBox();
    if (wraps) {
      expect(selector.y).toBeGreaterThanOrEqual(title.y + title.height);
    } else {
      expect(Math.abs(selector.y + selector.height / 2 - title.y - title.height / 2)).toBeLessThan(1);
      const gap = selector.x - title.x - title.width;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(24.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const toolbar = await page.locator('.toolbar').evaluate(node => ({
      scrollWidth: node.scrollWidth, clientWidth: node.clientWidth,
    }));
    expect(toolbar.scrollWidth).toBeLessThanOrEqual(toolbar.clientWidth);
  });
}

test('placement previews do not add instructions or shift the view controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const board = page.locator('#board');
  const controls = page.locator('.more');
  const before = await controls.boundingBox();
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  await expect(page.locator('#hint')).toBeHidden();
  expect((await controls.boundingBox()).y).toBeCloseTo(before.y, 1);

  await page.keyboard.press('Escape');
  const marker = await page.locator('[data-move="start"]').boundingBox();
  await page.mouse.move(marker.x + marker.width / 2, marker.y + marker.height / 2);
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  await expect(page.locator('#hint')).toBeHidden();
  expect((await controls.boundingBox()).y).toBeCloseTo(before.y, 1);
});

test('the focused board has no outline but keyboard controls retain theirs', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await expect(board).toBeFocused();
  await expect(board).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#restart')).toBeFocused();
  await expect(page.locator('#restart')).toHaveCSS('outline-style', 'solid');
});

for (const [colorScheme, width, background] of [
  ['light', 360, 'rgb(243, 241, 235)'],
  ['dark', 1280, 'rgb(23, 42, 43)'],
]) {
  test(`the ${colorScheme} system palette preserves readable, fixed-size stones`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('body')).toHaveCSS('background-color', background);
    await expect(page.locator('#board')).toHaveCSS('background-color', background);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.locator('#board').focus();
    for (let index = 0; index < 3; index++) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-stone]')).toHaveCount(index + 1);
    }
    const crosses = page.locator('[data-stone="X"]');
    const widthOf = locator => locator.evaluate(node => node.getBoundingClientRect().width);
    const first = await widthOf(crosses.nth(0));
    const second = await widthOf(crosses.nth(1));
    expect(first).toBeCloseTo(28, 1);
    expect(second).toBeCloseTo(first, 1);
    const oldStroke = await crosses.first().evaluate(node => getComputedStyle(node).stroke);
    await page.emulateMedia({ colorScheme: colorScheme === 'light' ? 'dark' : 'light' });
    await expect(crosses.first()).not.toHaveCSS('stroke', oldStroke);
    await expect(page.locator('[data-stone]')).toHaveCount(3);
    expect(await widthOf(crosses.first())).toBeCloseTo(first, 1);
  });
}

test('a system theme change preserves an active placement gesture and focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  const point = await page.locator('[data-move="start"]').boundingBox();
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2);
  await page.mouse.down();
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(23, 42, 43)');
  await expect(board).toBeFocused();
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  await expect(page.locator('#status')).toHaveText('O to move');
});
