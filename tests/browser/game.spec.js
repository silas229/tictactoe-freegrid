import { test, expect } from '@playwright/test';

test('keyboard moves create alternating stones and restart clears the game', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await expect(board).toHaveAttribute('aria-label', /Arrow keys/);
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  await expect(page.locator('#status')).toHaveText('O to move');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(2);
  await expect(page.locator('#status')).toHaveText('X to move');
  await page.locator('#restart').click();
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await expect(page.locator('#status')).toHaveText('X to move');
});

test('stone symbols keep their screen size when the viewport changes', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const symbol = page.locator('[data-stone] path');
  await expect(symbol).toHaveCount(1);
  const screenWidth = () => symbol.evaluate(path => path.getBoundingClientRect().width);
  await expect.poll(screenWidth).toBeGreaterThan(20);
  const before = await symbol.evaluate(path => path.getBoundingClientRect().width);
  await page.setViewportSize({ width: 500, height: 700 });
  await expect.poll(screenWidth).toBeGreaterThan(20);
  const after = await screenWidth();
  expect(Math.abs(after - before)).toBeLessThan(0.1);
});

test('touch release commits once and a subsequent synthetic click does not repeat the move', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();
  await page.goto('/');
  const marker = page.locator('[data-move="start"]');
  const box = await marker.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  await expect(page.locator('#status')).toHaveText('O to move');
  await page.locator('#board').dispatchEvent('click');
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  await context.close();
});

test('mouse hover previews a move and clicking outside a marker does not place it', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  const marker = page.locator('[data-move="start"]');
  const markerBox = await marker.boundingBox();
  await page.mouse.move(markerBox.x + markerBox.width / 2, markerBox.y + markerBox.height / 2);
  await expect(board.locator('.preview')).toHaveCount(1);

  const boardBox = await board.boundingBox();
  await page.mouse.click(boardBox.x + 8, boardBox.y + 8);
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await expect(board.locator('.preview')).toHaveCount(0);
});

test('Escape clears a keyboard selection without placing a stone', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await expect(board.locator('.preview')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(board.locator('.preview')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(0);
});

test('window blur clears a pending keyboard selection', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await expect(board.locator('.preview')).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(board.locator('.preview')).toHaveCount(0);
});

test('pointer cancellation clears the preview and releases pointer capture', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  const marker = page.locator('[data-move="start"]');
  const markerBox = await marker.boundingBox();
  await page.mouse.move(markerBox.x + markerBox.width / 2, markerBox.y + markerBox.height / 2);

  await board.evaluate(element => {
    window.pointerDownId = new Promise(resolve => {
      element.addEventListener('pointerdown', event => resolve(event.pointerId), { once: true });
    });
  });
  const pointerIdPromise = page.evaluate(() => window.pointerDownId);
  const [, pointerId] = await Promise.all([page.mouse.down(), pointerIdPromise]);
  await expect(board.locator('.preview')).toHaveCount(1);
  await expect.poll(() => board.evaluate((element, id) => element.hasPointerCapture(id), pointerId))
    .toBe(true);
  await board.evaluate((element, id) => {
    element.dispatchEvent(new PointerEvent('pointercancel', {
      bubbles: true,
      pointerId: id,
      pointerType: 'mouse',
    }));
  }, pointerId);
  await expect(board.locator('.preview')).toHaveCount(0);
  await expect.poll(() => board.evaluate((element, id) => element.hasPointerCapture(id), pointerId))
    .toBe(false);
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await page.mouse.up();
});

test('camera stays still while a mouse move is selected', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(2);

  const visibleMarker = await board.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const marker = [...element.querySelectorAll('[data-move]')].find(item => {
      const rect = item.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 &&
        rect.left >= bounds.left && rect.right <= bounds.right &&
        rect.top >= bounds.top && rect.bottom <= bounds.bottom;
    });
    if (!marker) return null;
    const rect = marker.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  expect(visibleMarker).not.toBeNull();
  await page.mouse.move(visibleMarker.x, visibleMarker.y);
  const preview = board.locator('.preview');
  await expect(preview).toHaveCount(1);
  const stonePositions = await board.locator('[data-stone]').evaluateAll(stones =>
    stones.map(stone => stone.getAttribute('transform')));
  await expect.poll(() => board.locator('[data-stone]').evaluateAll(stones =>
    stones.map(stone => stone.getAttribute('transform')))).toEqual(stonePositions);
});

test('keyboard selection brings an offscreen legal move into view', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.locator('summary').click();
  await page.locator('#pan').click();
  const area = await board.boundingBox();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height * 2);
  await page.mouse.up();
  await page.locator('#pan').click();
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');

  const selected = board.locator('.marker.selected');
  await expect(selected).toHaveCount(1);
  const boardBox = await board.boundingBox();
  const moveBox = await selected.boundingBox();
  expect(moveBox).not.toBeNull();
  expect(Math.abs(moveBox.x + moveBox.width / 2 - (boardBox.x + boardBox.width / 2))).toBeLessThan(0.1);
  expect(Math.abs(moveBox.y + moveBox.height / 2 - (boardBox.y + boardBox.height / 2))).toBeLessThan(0.1);
});

test('pan mode keeps pointer drags from placing a stone', async ({ page }) => {
  await page.goto('/');
  const board = page.locator('#board');
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const stone = page.locator('[data-stone]');
  await expect(stone).toHaveCount(1);
  await page.locator('summary').click();
  await page.locator('#pan').click();
  await expect(page.locator('#pan')).toHaveAttribute('aria-pressed', 'true');
  const stoneBefore = await stone.boundingBox();
  const box = await board.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30);
  await page.mouse.up();
  const stoneAfter = await stone.boundingBox();
  expect(stoneAfter.x - stoneBefore.x).toBeCloseTo(60, 0);
  expect(stoneAfter.y - stoneBefore.y).toBeCloseTo(30, 0);
  await expect(stone).toHaveCount(1);
  await page.locator('#pan').click();
  await expect(page.locator('#pan')).toHaveAttribute('aria-pressed', 'false');
});
