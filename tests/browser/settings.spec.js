import { test, expect } from '@playwright/test';
import { playWithKeyboard } from './helpers.js';
import { uniqueRotatedMoves } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('summary').click();
});

test('the menu defaults to simple rules and an enabled grid preview', async ({ page }) => {
  await expect(page.getByLabel('Mode', { exact: true })).toHaveValue('45');
  await expect(page.getByLabel('Grid preview', { exact: true })).toBeChecked();
  await playWithKeyboard(page, ['start', 'opening-0']);
  await expect(page.locator('[data-move]')).toHaveCount(37);
});

test('accepting a mode change restarts in the chosen mode and clears panning', async ({ page }) => {
  await playWithKeyboard(page, ['start', 'opening-0']);
  await page.locator('#pan').click();
  for (const [mode, count] of [['free', 57], ['45', 37]]) {
    const prompt = page.waitForEvent('dialog');
    const change = page.getByLabel('Mode', { exact: true }).selectOption(mode);
    const dialog = await prompt;
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toMatch(/new game/i);
    await dialog.accept();
    await change;
    await expect(page.locator('[data-stone]')).toHaveCount(0);
    await expect(page.locator('#pan')).toHaveAttribute('aria-pressed', 'false');
    await playWithKeyboard(page, ['start', 'opening-0']);
    await expect(page.locator('[data-move]')).toHaveCount(count);
  }
});

test('cancelling a mode change keeps the current game and restores the menu choice', async ({ page }) => {
  await playWithKeyboard(page, ['start', 'opening-0']);
  const positions = await page.locator('[data-stone]').evaluateAll(
    stones => stones.map(stone => stone.getAttribute('transform')),
  );
  const prompt = page.waitForEvent('dialog');
  const change = page.getByLabel('Mode', { exact: true }).selectOption('free');
  await (await prompt).dismiss();
  await change;
  await expect(page.getByLabel('Mode', { exact: true })).toHaveValue('45');
  await expect(page.locator('[data-move]')).toHaveCount(37);
  expect(await page.locator('[data-stone]').evaluateAll(
    stones => stones.map(stone => stone.getAttribute('transform')),
  )).toEqual(positions);
});

for (const mode of ['45', 'free']) {
  test(`grid previews toggle without changing legal moves or stones in ${mode} mode`, async ({ page }) => {
    await page.getByLabel('Mode', { exact: true }).selectOption(mode);
    await playWithKeyboard(page, ['start', 'opening-0']);
    const board = page.locator('#board');
    const moves = await board.locator('[data-move]').evaluateAll(
      markers => markers.map(marker => marker.dataset.move),
    );
    const preview = page.getByLabel('Grid preview', { exact: true });
    await preview.uncheck();
    await board.focus();
    await page.keyboard.press('ArrowRight');
    await expect(board.locator('.stone.preview')).toHaveCount(1);
    await expect(board.locator('.grid-preview')).toHaveCount(0);
    await preview.check();
    await board.focus();
    await page.keyboard.press('ArrowRight');
    await expect(board.locator('.grid-preview')).toHaveCount(6);
    expect(await board.locator('[data-move]').evaluateAll(
      markers => markers.map(marker => marker.dataset.move),
    )).toEqual(moves);
    await expect(board.locator('[data-stone]')).toHaveCount(2);
  });
}

test('disabling previews does not hide a uniquely determined grid', async ({ page }) => {
  await page.getByLabel('Grid preview', { exact: true }).uncheck();
  await playWithKeyboard(page, uniqueRotatedMoves);
  await expect(page.locator('.grid-line')).toHaveCount(6);
  await expect(page.locator('.grid-preview')).toHaveCount(0);
});
