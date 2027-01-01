
import { test, expect } from '@playwright/test';
import { gotoLogin, openChat } from '../ajrasakha-helpers';

test.describe('Application loading and navigation', () => {
  test('APP-001: local document loads and identifies the AjraSakha application', async ({ page }) => {
    const response = await page.goto('/', {
      waitUntil: 'domcontentloaded',
    });

    expect(response, 'Application navigation should return a document response').not.toBeNull();
    expect(response!.ok(), 'Application document should return a successful HTTP response').toBe(true);

    await expect(page).toHaveTitle(/AjraSakha|LibreChat/i);
  });

  test('APP-002: login route renders login form', async ({ page }) => {
    await gotoLogin(page);

    await expect(
      page.getByText('Your farming expert, one question away.'),
    ).toBeVisible();

    await expect(
      page.getByRole('textbox', { name: 'Email' }),
    ).toBeVisible();

    await expect(
      page.getByRole('textbox', { name: 'Password' }),
    ).toBeVisible();
  });

  test('APP-003: authenticated chat route exposes text composer', async ({ page }) => {
    await openChat(page);

    const composer = page.getByTestId('text-input');

    await expect(composer).toBeVisible();
    await expect(composer).toBeEnabled();
  });

  test('APP-004: new chat navigation remains available', async ({ page }) => {
    await openChat(page);

    const newChat = page.getByText('New chat');

    await expect(newChat).toBeVisible();
  });

  test('APP-005: language control is available', async ({ page }) => {
    await openChat(page);

    const languageControl = page.getByRole('button', {
      name: /Language:/,
    });

    await expect(languageControl).toBeVisible();
    await expect(languageControl).toBeEnabled();
  });

  test('APP-006: development notice is visible', async ({ page }) => {
    await openChat(page);

    await expect(
      page.getByText(/under development.*testing/i),
    ).toBeVisible();
  });

  test('APP-007: Voice and Text tabs are both available', async ({ page }) => {
    await openChat(page);

    const voiceTab = page.getByRole('tab', { name: 'Voice' });
    const textTab = page.getByRole('tab', { name: 'Text' });

    await expect(voiceTab).toBeVisible();
    await expect(textTab).toBeVisible();

    await expect(voiceTab).toBeEnabled();
    await expect(textTab).toBeEnabled();
  });

  test('APP-008: terms of service opens from the login layout', async ({ page }) => {
    await gotoLogin(page);

    const termsButton = page.getByRole('button', {
      name: 'Terms of service',
    });

    await expect(termsButton).toBeVisible();
    await expect(termsButton).toBeEnabled();

    await termsButton.click();

    const termsDialog = page.getByRole('dialog');

    await expect(termsDialog).toBeVisible();

    await expect(
      termsDialog.getByRole('heading', {
        name: /Terms of Service/i,
      }),
    ).toBeVisible();
  });
});
