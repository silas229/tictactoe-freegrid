import { expect } from '@playwright/test';

export async function pauseClock(page) {
  await page.clock.install({ time: '2026-01-01T00:00:00Z' });
  await page.clock.pauseAt('2026-01-01T00:01:00Z');
}

export async function playWithKeyboard(page, ids) {
  const board = page.locator('#board');
  const before = await board.locator('[data-stone]').count();
  await board.focus();
  for (const [index, id] of ids.entries()) {
    await expect(board.locator(`[data-move="${id}"]`)).toHaveCount(1);
    const count = await board.locator('[data-move]').count();
    for (let attempt = 0; attempt < count; attempt++) {
      await page.keyboard.press('ArrowRight');
      if (await board.locator('.selected').getAttribute('data-move') === id) break;
    }
    await expect(board.locator('.selected')).toHaveAttribute('data-move', id);
    await page.keyboard.press('Enter');
    await expect(board.locator('[data-stone]')).toHaveCount(before + index + 1);
  }
}
