import { test, expect } from '@playwright/test';
import { playWithKeyboard } from './helpers.js';
import { winningMoves, drawingMoves } from './fixtures.js';

async function centerOf(locator) {
  await expect(locator).toHaveCount(1);
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.vibrations = [];
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: duration => {
        window.vibrations.push(duration);
        return true;
      },
    });
  });
  await page.goto('/');
});

test('mouse snapping pulses only on new legal positions, not keyboard selection or panning', async ({ page }) => {
  await page.locator('#restart').click();
  const pulses = () => page.evaluate(() => window.vibrations);
  const start = await centerOf(page.locator('[data-move="start"]'));
  await page.mouse.move(start.x, start.y);
  await expect.poll(pulses).toEqual([25]);
  await page.mouse.move(start.x + 2, start.y + 2);
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  expect(await pulses()).toEqual([25]);

  for (const [index, id] of ['opening-0', 'opening-1'].entries()) {
    const point = await centerOf(page.locator(`[data-move="${id}"]`));
    await page.mouse.move(point.x, point.y);
    await expect.poll(pulses).toEqual(Array(index + 2).fill(25));
  }
  const board = page.locator('#board');
  const bounds = await board.boundingBox();
  await page.mouse.move(bounds.x + 8, bounds.y + 8);
  await expect(page.locator('.stone.preview')).toHaveCount(0);
  await board.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  expect(await pulses()).toEqual([25, 25, 25]);

  await page.locator('summary').click();
  await page.locator('#pan').click();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y + 20);
  await page.mouse.up();
  expect(await pulses()).toEqual([25, 25, 25]);
});

test.describe('touch haptics', () => {
  test.use({ hasTouch: true });

  test('touch dragging pulses on snapping without repeating on release or cancellation', async ({ page, context }) => {
    await page.locator('#restart').click();
    const session = await context.newCDPSession(page);
    const target = await centerOf(page.locator('[data-move="start"]'));
    const bounds = await page.locator('#board').boundingBox();
    const start = { x: bounds.x + 20, y: bounds.y + 20 };
    const touch = (type, points) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: points,
    });
    await touch('touchStart', [start]);
    await touch('touchMove', [target]);
    await expect(page.locator('.stone.preview')).toHaveCount(1);
    expect(await page.evaluate(() => window.vibrations)).toEqual([25]);
    await touch('touchMove', [{ x: target.x + 1, y: target.y + 1 }]);
    await touch('touchCancel', []);
    expect(await page.evaluate(() => window.vibrations)).toEqual([25]);
    await expect(page.locator('[data-stone]')).toHaveCount(0);

    await touch('touchStart', [start]);
    await touch('touchMove', [target]);
    await touch('touchEnd', []);
    await expect(page.locator('[data-stone]')).toHaveCount(1);
    expect(await page.evaluate(() => window.vibrations)).toEqual([25, 25]);
  });
});

test('hover feedback waits for the browser-required user activation', async ({ page, context }) => {
  // Locator assertions activate Chromium; settle initial layout without a gesture.
  const session = await context.newCDPSession(page);
  const read = async expression => {
    const { result } = await session.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: false,
    });
    return result.value;
  };
  const start = await read(`(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const box = document.querySelector('[data-move="start"]').getBoundingClientRect();
      return {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        hasBeenActive: navigator.userActivation.hasBeenActive,
      };
    })()`);
  expect(start.hasBeenActive).toBe(false);
  await page.mouse.move(start.x, start.y);
  await expect.poll(() => read(`({
    previews: document.querySelectorAll('.stone.preview').length,
    vibrations: window.vibrations,
    hasBeenActive: navigator.userActivation.hasBeenActive,
  })`)).toEqual({ previews: 1, vibrations: [], hasBeenActive: false });
  await page.locator('#restart').click();
  await page.mouse.move(start.x, start.y);
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  expect(await page.evaluate(() => window.vibrations)).toEqual([25]);
});

test('browsers without vibration retain previews and placement', async ({ page }) => {
  await page.evaluate(() => Object.defineProperty(navigator, 'vibrate', { value: undefined }));
  const start = await centerOf(page.locator('[data-move="start"]'));
  await page.mouse.move(start.x, start.y);
  await expect(page.locator('.stone.preview')).toHaveCount(1);
  await page.mouse.click(start.x, start.y);
  await expect(page.locator('[data-stone]')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
});

test('a win produces one longer pulse and completed-game input cannot repeat it', async ({ page }) => {
  await playWithKeyboard(page, winningMoves);
  await expect(page.locator('#status')).toHaveText('X wins!');
  expect(await page.evaluate(() => window.vibrations)).toEqual([150]);
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.vibrations)).toEqual([150]);
  await page.locator('#restart').click();
  expect(await page.evaluate(() => window.vibrations)).toEqual([150]);
});

test('a draw does not produce a victory pulse', async ({ page }) => {
  await playWithKeyboard(page, drawingMoves);
  await expect(page.locator('#status')).toHaveText('Draw.');
  expect(await page.evaluate(() => window.vibrations)).toEqual([]);
});
