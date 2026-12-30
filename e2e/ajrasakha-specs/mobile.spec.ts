import { test, expect } from '@playwright/test';
import { openChat, submitText, mockChatResponse } from '../ajrasakha-helpers';

test.describe('Mobile and responsive chat behavior', () => {
  test('MOB-001: text input fits mobile viewport', async ({ page }) => {
    await openChat(page);
    const box = await page.getByTestId('text-input').boundingBox();
    expect(box).not.toBeNull();
    expect((box?.width ?? 0) > 0).toBe(true);
  });

  test('MOB-002: send button is usable on mobile', async ({ page }) => {
    await mockChatResponse(page, 'Mobile query response received.');
    await openChat(page);
    await submitText(page, 'Mobile rice question');
    await expect(page.getByText('Mobile query response received.')).toBeVisible();
  });

  test('MOB-003: no horizontal page overflow', async ({ page }) => {
    await openChat(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });

  test('MOB-004: language selector opens on mobile', async ({ page }) => {
    await openChat(page);
    await page.getByRole('button', { name: /Language:/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('MOB-005: new chat control is usable', async ({ page }) => {
    await openChat(page);
    await page.getByText('New chat').click();
    await expect(page.getByTestId('text-input')).toBeVisible();
  });

  test('MOB-006: long mobile query remains readable in the composer', async ({ page }) => {
    await openChat(page);
    const longQuery = 'मिट्टी और बारिश '.repeat(12);
    await page.getByTestId('text-input').fill(longQuery);
    await expect(page.getByTestId('text-input')).toHaveValue(longQuery);
  });
});
