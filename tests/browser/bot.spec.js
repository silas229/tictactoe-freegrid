import { test, expect } from '@playwright/test';
import { pauseClock } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('local is the default and bot controls are compact at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(page.getByRole('tab', { name: 'Local', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Level', { exact: true })).toBeHidden();
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  await expect(page.getByLabel('Level', { exact: true })).toHaveValue('medium');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('[data-stone]')).toHaveCount(0);
});

for (const difficulty of ['easy', 'medium', 'hard']) {
  test(`${difficulty} automatically plays O and prevents human input while thinking`, async ({ page }) => {
    await pauseClock(page);
    await page.getByRole('tab', { name: 'Bot', exact: true }).click();
    await page.getByLabel('Level', { exact: true }).selectOption(difficulty);
    const board = page.locator('#board');
    await board.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-stone="X"]')).toHaveCount(1);
    await expect(board).toHaveAttribute('aria-busy', 'true');
    await expect(board).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#status')).toHaveText('O is thinking');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const marker = await page.locator('[data-move]').first().boundingBox();
    const pointer = {
      button: 0, pointerId: 7, pointerType: 'touch',
      clientX: marker.x + marker.width / 2, clientY: marker.y + marker.height / 2,
    };
    await board.dispatchEvent('pointerdown', pointer);
    await board.dispatchEvent('pointermove', pointer);
    await board.dispatchEvent('pointerup', pointer);
    await expect(board.locator('.stone.preview')).toHaveCount(0);
    await expect(page.locator('[data-stone]')).toHaveCount(1);
    await page.clock.runFor(500);
    await expect(page.locator('[data-stone="O"]')).toHaveCount(1);
    await expect(page.locator('[data-stone]')).toHaveCount(2);
    await expect(board).toHaveAttribute('aria-busy', 'false');
    await expect(board).toHaveAttribute('aria-disabled', 'false');
    await expect(page.locator('#status')).toHaveText('X to move');
    await expect(page.locator('#error')).toBeHidden();
  });
}

test('restarting cancels a pending O turn without placing a stale stone', async ({ page }) => {
  await pauseClock(page);
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  await page.locator('#board').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('#board')).toHaveAttribute('aria-busy', 'true');
  await page.locator('#restart').click();
  await page.clock.runFor(1000);
  await expect(page.locator('[data-stone]')).toHaveCount(0);
  await expect(page.locator('#status')).toHaveText('X to move');
  await expect(page.getByRole('tab', { name: 'Bot', exact: true })).toHaveAttribute('aria-selected', 'true');
});

test('changing opponent or level confirms before restarting and cancellation preserves the game', async ({ page }) => {
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  await page.locator('#board').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(2);
  for (const accept of [false, true]) {
    const prompt = page.waitForEvent('dialog');
    const change = page.getByLabel('Level', { exact: true }).selectOption('hard');
    const dialog = await prompt;
    if (accept) await dialog.accept();
    else await dialog.dismiss();
    await change;
    await expect(page.getByLabel('Level', { exact: true })).toHaveValue(accept ? 'hard' : 'medium');
    await expect(page.locator('[data-stone]')).toHaveCount(accept ? 0 : 2);
  }
  await page.locator('#board').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(2);
  for (const accept of [false, true]) {
    const prompt = page.waitForEvent('dialog');
    const change = page.getByRole('tab', { name: 'Local', exact: true }).click();
    const dialog = await prompt;
    if (accept) await dialog.accept();
    else await dialog.dismiss();
    await change;
    await expect(page.getByRole('tab', { name: accept ? 'Local' : 'Bot', exact: true }))
      .toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-stone]')).toHaveCount(accept ? 0 : 2);
  }
  await expect(page.getByLabel('Level', { exact: true })).toBeHidden();
});

test('changing players or rules while thinking cancels the scheduled move', async ({ page }) => {
  await pauseClock(page);
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  for (const change of ['level', 'rules', 'players']) {
    await page.locator('#board').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('#board')).toHaveAttribute('aria-busy', 'true');
    page.once('dialog', dialog => dialog.accept());
    if (change === 'level') await page.getByLabel('Level', { exact: true }).selectOption('hard');
    if (change === 'rules') {
      await page.locator('summary').click();
      await page.getByLabel('Mode', { exact: true }).selectOption('free');
    }
    if (change === 'players') await page.getByRole('tab', { name: 'Local', exact: true }).click();
    await page.clock.runFor(1000);
    await expect(page.locator('[data-stone]')).toHaveCount(0);
    await expect(page.locator('#status')).toHaveText('X to move');
  }
});

test('the players tabs support keyboard switching', async ({ page }) => {
  await page.getByRole('tab', { name: 'Local', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Bot', exact: true })).toBeFocused();
  await expect(page.getByLabel('Level', { exact: true })).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: 'Local', exact: true })).toBeFocused();
  await expect(page.getByLabel('Level', { exact: true })).toBeHidden();
});

test('a complete bot game stops scheduling moves after a result', async ({ page }) => {
  await page.getByRole('tab', { name: 'Bot', exact: true }).click();
  await page.getByLabel('Level', { exact: true }).selectOption('hard');
  for (let turn = 0; turn < 5; turn++) {
    const before = await page.locator('[data-stone]').count();
    await page.locator('#board').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('[data-stone]').count()).toBeGreaterThan(before);
    await expect(page.locator('#board')).toHaveAttribute('aria-busy', 'false');
    if (/wins|Draw/.test(await page.locator('#status').innerText())) break;
  }
  await expect(page.locator('#status')).toHaveText(/wins|Draw/);
  const count = await page.locator('[data-stone]').count();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-stone]')).toHaveCount(count);
  await expect(page.locator('#error')).toBeHidden();
});
