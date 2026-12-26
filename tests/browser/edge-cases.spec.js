import { test, expect } from '@playwright/test';
import { winningMoves, drawingMoves, uniqueRotatedMoves, edgeBlockingMoves } from './fixtures.js';

async function centerOf(locator) {
  let box;
  await expect(async () => {
    box = await locator.boundingBox();
    expect(box).not.toBeNull();
  }).toPass();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function playMoves(page, ids) {
  const board = page.locator('#board');
  const startingCount = await page.locator('[data-stone]').count();
  for (const [index, id] of ids.entries()) {
    const marker = page.locator(`[data-move="${id}"]`);
    await expect(marker).toHaveCount(1);
    const point = await centerOf(marker);
    const area = await board.boundingBox();
    const visible = point.x >= area.x + 10 && point.x <= area.x + area.width - 10 &&
      point.y >= area.y + 10 && point.y <= area.y + area.height - 10;
    if (visible) {
      await page.mouse.click(point.x, point.y);
    } else {
      await board.focus();
      const count = await page.locator('[data-move]').count();
      for (let attempt = 0; attempt < count; attempt++) {
        await page.keyboard.press('ArrowRight');
        if (await marker.getAttribute('class') === 'marker selected') break;
      }
      await expect(marker).toHaveClass('marker selected');
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('[data-stone]')).toHaveCount(startingCount + index + 1);
  }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('restart clears the board even when the camera target does not change', async ({ page }) => {
  await playMoves(page, ['start']);
  await page.locator('#restart').click();
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await expect(page.locator('#status')).toHaveText('X to move');
  await expect(page.locator('[data-move="start"]')).toHaveCount(1);
});

test('keyboard confirmation cannot place a stone during an active pointer gesture', async ({ page }) => {
  const marker = page.locator('[data-move="start"]');
  const point = await centerOf(marker);
  await page.locator('#board').focus();
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('[data-stone]')).toHaveCount(1);
});

test('resizing cancels an active gesture and its stale preview', async ({ page }) => {
  const marker = page.locator('[data-move="start"]');
  const point = await centerOf(marker);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await expect(page.locator('.preview')).toHaveCount(1);
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(page.locator('.preview')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('[data-stone]')).toHaveCount(0);
});

test('a complete winning game announces the winner and rejects further input', async ({ page }) => {
  await playMoves(page, winningMoves);
  await expect(page.locator('#status')).toHaveText('X wins!');
  await expect(page.locator('.win-line')).toHaveCount(1);
  await expect(page.locator('[data-move]')).toHaveCount(0);
  await page.locator('#board').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(5);
});

test('the completed board can still be panned without allowing another move', async ({ page }) => {
  await playMoves(page, winningMoves);
  await page.locator('summary').click();
  await page.locator('#pan').click();
  const stone = page.locator('[data-stone]').first();
  const before = await stone.boundingBox();
  const point = await centerOf(page.locator('#board'));
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 50, point.y + 25);
  await page.mouse.up();
  const after = await stone.boundingBox();
  expect(after.x - before.x).toBeCloseTo(50, 0);
  expect(after.y - before.y).toBeCloseTo(25, 0);
  await expect(page.locator('[data-stone]')).toHaveCount(5);
});

test('a complete nine-stone game without a winner is a draw', async ({ page }) => {
  await playMoves(page, drawingMoves);
  await expect(page.locator('#status')).toHaveText('Draw.');
  await expect(page.locator('[data-move]')).toHaveCount(0);
  await expect(page.locator('.win-line')).toHaveCount(0);
});

test('a uniquely determined rotated grid aligns with no symbol scaling', async ({ page }) => {
  await playMoves(page, uniqueRotatedMoves.slice(0, 2));
  await expect(page.locator('.grid-line')).toHaveCount(0);
  const before = await page.locator('[data-stone="O"] circle').evaluate(
    element => element.getBoundingClientRect().width,
  );
  await playMoves(page, uniqueRotatedMoves.slice(2));
  await expect(page.locator('.grid-line')).toHaveCount(6);
  const after = await page.locator('[data-stone="O"] circle').evaluate(
    element => element.getBoundingClientRect().width,
  );
  expect(Math.abs(after - before)).toBeLessThan(0.1);
  const aligned = await page.locator('.grid-line').evaluateAll(lines =>
    lines.every(line =>
      Math.abs(Number(line.getAttribute('x1')) - Number(line.getAttribute('x2'))) < 0.1 ||
      Math.abs(Number(line.getAttribute('y1')) - Number(line.getAttribute('y2'))) < 0.1),
  );
  expect(aligned).toBe(true);
});

test('mobile edge moves remain visible and the right-hand threat can be blocked by touch', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 407, height: 850 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const mobile = await context.newPage();
  try {
    await mobile.goto('/');
    await playMoves(mobile, edgeBlockingMoves);
    const board = mobile.locator('#board');
    const outside = () => board.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return [...element.querySelectorAll('[data-move], [data-stone]')].filter(item => {
        const box = item.getBoundingClientRect();
        return box.left < bounds.left + 16 || box.right > bounds.right - 16 ||
          box.top < bounds.top + 16 || box.bottom > bounds.bottom - 16;
      }).map(item => item.dataset.move ?? item.dataset.stone);
    });
    await expect.poll(outside).toEqual([]);
    await expect(board.locator('[data-move="point--141421356-141421356"]')).toHaveCount(1);
    const block = board.locator('[data-move="point-212132034-70710678"]');
    const point = await centerOf(block);
    await mobile.touchscreen.tap(point.x, point.y);
    await expect(board.locator('[data-stone]')).toHaveCount(5);
    await expect(board.locator('[data-stone="X"]')).toHaveCount(3);
    await expect(mobile.locator('#status')).toHaveText('O to move');
    const width = await board.locator('[data-stone="X"] path').first().evaluate(
      element => element.getBoundingClientRect().width,
    );
    expect(width).toBeCloseTo(28, 1);
    await mobile.setViewportSize({ width: 850, height: 407 });
    await expect.poll(outside).toEqual([]);
  } finally {
    await context.close();
  }
});

test.describe('touch dragging', () => {
  test.use({ hasTouch: true });

  test('drag previews, cancellation clears it, and release confirms one move', async ({ page, context }) => {
    const session = await context.newCDPSession(page);
    const board = page.locator('#board');
    const target = await centerOf(page.locator('[data-move="start"]'));
    const bounds = await board.boundingBox();
    const start = { x: bounds.x + 20, y: bounds.y + 20 };
    const touch = (type, points) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: points,
    });
    await touch('touchStart', [start]);
    await touch('touchMove', [target]);
    await expect(page.locator('.preview')).toHaveCount(1);
    await touch('touchCancel', []);
    await expect(page.locator('.preview')).toHaveCount(0);
    await expect(page.locator('[data-stone]')).toHaveCount(0);
    await touch('touchStart', [start]);
    await touch('touchMove', [target]);
    await touch('touchEnd', []);
    await expect(page.locator('[data-stone]')).toHaveCount(1);
    await board.dispatchEvent('click');
    await expect(page.locator('[data-stone]')).toHaveCount(1);
  });
});

test.describe('45-degree experiment', () => {
  test.use({ viewport: { width: 407, height: 850 }, hasTouch: true });
  test.beforeEach(async ({ page }) => {
    await page.goto('/?angles=45');
  });

  test('nearby moves are emphasized and one possible grid previews without fixing the board', async ({ page }) => {
    await playMoves(page, ['start', 'opening-0']);
    const board = page.locator('#board');
    await expect(board.locator('[data-move]')).toHaveCount(37);
    const midpoint = board.locator('[data-move="point-50000000-0"]');
    const point = await centerOf(midpoint);
    await page.mouse.move(point.x, point.y);
    await expect(board.locator('.grid-preview')).toHaveCount(6);
    await expect(board.locator('.grid-line')).toHaveCount(0);
    await expect(board.locator('[data-move]')).toHaveCount(37);
    await expect(board.locator('[data-stone]')).toHaveCount(2);
    const opacity = await board.locator('.marker:not(.selected)').evaluateAll(markers =>
      markers.reduce((groups, marker) => {
        const key = marker.hasAttribute('data-near') ? 'near' : 'far';
        groups[key].push(Number(getComputedStyle(marker).opacity));
        return groups;
      }, { near: [], far: [] }),
    );
    expect(opacity.near.length).toBeGreaterThan(0);
    expect(opacity.far.length).toBeGreaterThan(0);
    expect(Math.min(...opacity.near)).toBeGreaterThan(Math.max(...opacity.far));
    await board.focus();
    await page.keyboard.press('Escape');
    await expect(board.locator('.grid-preview')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(board.locator('.grid-preview')).toHaveCount(6);
    await page.locator('#restart').click();
    await playMoves(page, ['start', 'opening-0']);
    await expect(board.locator('[data-move]')).toHaveCount(37);
  });

  test('touch previews are cancellable and the screenshot blocking move stays reachable', async ({ page, context }) => {
    await playMoves(page, ['start', 'opening-0']);
    const board = page.locator('#board');
    const point = await centerOf(board.locator('[data-move="point-50000000-0"]'));
    const bounds = await board.boundingBox();
    const session = await context.newCDPSession(page);
    const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x: bounds.x + 10, y: bounds.y + 10 }]);
    await touch('touchMove', [point]);
    await expect(board.locator('.grid-preview')).toHaveCount(6);
    await touch('touchCancel', []);
    await expect(board.locator('.grid-preview')).toHaveCount(0);
    await expect(board.locator('[data-stone]')).toHaveCount(2);
    await page.locator('#restart').click();
    await playMoves(page, edgeBlockingMoves);
    const block = await centerOf(board.locator('[data-move="point-212132034-70710678"]'));
    expect(block.x).toBeGreaterThan(bounds.x + 16);
    expect(block.x).toBeLessThan(bounds.x + bounds.width - 16);
    await page.touchscreen.tap(block.x, block.y);
    await expect(board.locator('[data-stone]')).toHaveCount(5);
    await expect(page.locator('#status')).toHaveText('O to move');
  });
});
