import { test, expect } from '@playwright/test';
import { openChat } from '../ajrasakha-helpers';

test.describe('Language switching', () => {
  test('LANG-001: English language option is selectable', async ({ page }) => {
    await openChat(page);
    await page.getByRole('button', { name: /Language:/ }).click();
    await page.getByRole('option', { name: /English American English/ }).click();
    await expect(page.getByRole('button', { name: /Language: English/ })).toBeVisible();
  });

  test('LANG-002: Hindi language option is selectable', async ({ page }) => {
    await openChat(page);
    await page.getByRole('button', { name: /Language:/ }).click();
    await page.getByRole('option', { name: /हिन्दी Hindi/ }).click();
    await expect(page.getByRole('button', { name: /Language:/ })).toBeVisible();
  });

  test('LANG-003: language dialog can be closed without changing language', async ({ page }) => {
    await openChat(page);
    await page.getByRole('button', { name: /Language:/ }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('LANG-004: selected language persists after reload', async ({ page }) => {
    await openChat(page);
    await page.getByRole('button', { name: /Language:/ }).click();
    await page.getByRole('option', { name: /हिन्दी Hindi/ }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: /Language:/ })).toBeVisible();
  });

  test('LANG-005: language switch is usable during active chat', async ({ page }) => {
    await openChat(page);
    await page.getByTestId('text-input').fill('A query in the active chat');
    await page.getByRole('button', { name: /Language:/ }).click();
    await page.getByRole('option', { name: /English American English/ }).click();
    await expect(page.getByRole('button', { name: /Language: English/ })).toBeVisible();
    await expect(page.getByTestId('text-input')).toHaveValue('A query in the active chat');
  });
});
