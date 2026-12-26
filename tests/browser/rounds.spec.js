import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { playWithKeyboard, pauseClock } from './helpers.js';
import { winningMoves, secondPlayerWinningMoves, drawingMoves } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('the loser opens the next game and unfinished restarts preserve that starter', async ({ page }) => {
  await playWithKeyboard(page, winningMoves);
  await expect(page.locator('#status')).toHaveText('X wins!');
  await page.locator('#restart').click();
  await expect(page.locator('#status')).toHaveText('O to move');
  await page.locator('#restart').click();
  await expect(page.locator('#status')).toHaveText('O to move');
  for (const ids of [['start'], ['start', 'opening-0']]) {
    await playWithKeyboard(page, ids);
    await expect(page.locator('[data-stone]').first()).toHaveAttribute('data-stone', 'O');
    await page.locator('#restart').click();
    await expect(page.locator('#status')).toHaveText('O to move');
    await expect(page.locator('[data-stone]')).toHaveCount(0);
  }
  await playWithKeyboard(page, winningMoves);
  await expect(page.locator('#status')).toHaveText('O wins!');
  await page.locator('#restart').click();
  await expect(page.locator('#status')).toHaveText('X to move');
  await playWithKeyboard(page, secondPlayerWinningMoves);
  await expect(page.locator('#status')).toHaveText('O wins!');
  await page.locator('#restart').click();
  await expect(page.locator('#status')).toHaveText('X to move');
});

test('consecutive draws alternate the opening player', async ({ page }) => {
  for (const next of ['O', 'X']) {
    await playWithKeyboard(page, drawingMoves);
    await expect(page.locator('#status')).toHaveText('Draw.');
    await page.locator('#restart').click();
    await expect(page.locator('#status')).toHaveText(`${next} to move`);
  }
});

test('O automatically opens in bot mode and unfinished bot restarts keep O starting', async ({ page }) => {
  await playWithKeyboard(page, winningMoves);
  await pauseClock(page);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  for (let round = 0; round < 2; round++) {
    await expect(page.locator('#status')).toHaveText('O is thinking');
    await expect(page.locator('#board')).toHaveAttribute('aria-disabled', 'true');
    await page.clock.runFor(500);
    await expect(page.locator('[data-stone="O"]')).toHaveCount(1);
    await expect(page.locator('[data-stone="X"]')).toHaveCount(0);
    await expect(page.locator('#status')).toHaveText('X to move');
    if (round === 0) await page.locator('#restart').click();
  }
  await expect(page.locator('#error')).toBeHidden();
});

test('the standalone offline HTML applies the same next-round rule', async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(pathToFileURL(resolve('dist/index.html')).href);
  await playWithKeyboard(page, winningMoves);
  await page.locator('#restart').click();
  await expect(page.locator('#status')).toHaveText('O to move');
  await playWithKeyboard(page, ['start', 'opening-0']);
  await expect(page.locator('[data-stone]').first()).toHaveAttribute('data-stone', 'O');
  await expect(page.locator('#error')).toBeHidden();
});
