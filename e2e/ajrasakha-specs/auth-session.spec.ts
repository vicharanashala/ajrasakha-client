import { test, expect } from '@playwright/test';
import { gotoLogin, openChat } from '../ajrasakha-helpers';

test.describe('Authentication and session handling', () => {
test('AUTH-001: login page requires email', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();

  try {
    // Prevent first-visit language dialog for this isolated validation test.
    await context.addInitScript(() => {
      localStorage.setItem('lang_selected', 'true');
    });

    await gotoLogin(page);

    // Verify the actual email input defined in LoginForm.tsx.
    const email = page.locator('#email');
    await expect(email).toBeVisible({ timeout: 30000 });
    await expect(email).toHaveValue('');

    // Submit without entering an email.
    const continueButton = page.getByTestId('login-button');
    await expect(continueButton).toBeEnabled();
    await continueButton.click();

    // Verify React Hook Form's actual email validation element.
    const emailError = page.locator('#email-error');
    await expect(emailError).toBeVisible();
    await expect(emailError).not.toBeEmpty();
  } finally {
    await context.close();
  }
});

  test('AUTH-002: login page requires password', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await gotoLogin(page);
      await page.getByRole('textbox', { name: 'Email' }).fill('e2e.invalid@gmail.com');
      await page.getByTestId('login-button').click();
      await expect(page.getByText(/Password is required|पासवर्ड आवश्यक है/)).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('AUTH-003: invalid credentials are rejected', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await gotoLogin(page);
      await page.getByRole('textbox', { name: 'Email' }).fill('e2e.invalid@gmail.com');
      await page.getByRole('textbox', { name: 'Password' }).fill('DefinitelyWrong!123');
      await page.getByTestId('login-button').click();
      await expect(
        page.getByText(/Couldn't log you in|लॉगिन नहीं हो सका|Unable to login|लॉगिन करने में असमर्थ/i),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('AUTH-004: password visibility toggle changes input mode', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await gotoLogin(page);
      const password = page.getByRole('textbox', { name: 'Password' });
      await expect(password).toBeVisible();
      await password.fill('TemporaryPassword!123');
      await expect(password).toHaveAttribute('type', 'password');
      await page.getByRole('button', { name: 'Show password' }).click();
      await expect(password).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      await expect(password).toHaveAttribute('type', 'password');
    } finally {
      await context.close();
    }
  });

  test('AUTH-005: forgot-password route is reachable', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    try {
      await gotoLogin(page);
      const startupResponse = await page.request.get('/api/config');
      expect(startupResponse.ok()).toBe(true);
      const startup = await startupResponse.json();
      const link = page.getByRole('link', { name: /forgot/i });
      if (startup.passwordResetEnabled === true) {
        await expect(link).toBeVisible();
        await link.click();
        await expect(page).toHaveURL(/forgot-password/);
        await expect(page.getByRole('form', { name: 'Password reset form' })).toBeVisible();
      } else {
        await expect(link).not.toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('AUTH-006: authenticated chat persists after reload', async ({ page }) => {
    await openChat(page);
    await page.reload();
    await closeLanguageDialog(page);
    await expect(page.getByTestId('text-input')).toBeVisible();
  });

  test('AUTH-007: refresh endpoint remains authorized', async ({ page }) => {
    await openChat(page);
    const response = await page.request.post('/api/auth/refresh');
    expect(response.status()).toBe(200);
    const contentType = response.headers()['content-type'] ?? '';
    expect(contentType).toContain('application/json');
    const body = await response.json();
    expect(typeof body.token).toBe('string');
    expect(body.token.length).toBeGreaterThan(0);
    expect(body.user).toBeTruthy();
    expect(typeof body.user.email).toBe('string');
    const authenticatedUserResponse = await page.request.get('/api/user', {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    expect(authenticatedUserResponse.status()).toBe(200);
    const authenticatedUser = await authenticatedUserResponse.json();
    expect(typeof authenticatedUser.email).toBe('string');
  });

  test('AUTH-008: account menu exposes logout control', async ({ page }) => {
    await openChat(page);
    await page.getByTestId('nav-user').click();
    await expect(page.getByText(/log out/i)).toBeVisible();
  });

  test('AUTH-009: protected chat route does not expose login form while authenticated', async ({ page }) => {
    await openChat(page);
    await expect(page.getByTestId('text-input')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Email' })).not.toBeVisible();
  });
});
