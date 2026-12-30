import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const loginUrl = '/login?redirect=false';

async function openLogin(page: import('@playwright/test').Page) {
  await page.goto(loginUrl);
  await expect(page.locator('#email')).toBeVisible();
}

function languageDialogHeading(page: import('@playwright/test').Page) {
  return page.getByRole('dialog').getByRole('heading');
}

async function chooseInitialLanguage(page: import('@playwright/test').Page, language: RegExp) {
  const dialog = page.getByRole('dialog');
  const heading = languageDialogHeading(page);
  await expect(heading).toBeVisible();
  await dialog.getByRole('button', { name: language }).click();
  await expect(heading).toBeHidden();
}

test.describe('Public login flows', () => {
  test.use({ storageState: undefined });

  test('first visit can select Hindi in the language dialog', async ({ page }) => {
    await openLogin(page);
    const dialog = page.getByRole('dialog');
    const heading = languageDialogHeading(page);
    await expect(heading).toBeVisible();
    await dialog.getByRole('button', { name: /Hindi/ }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(heading).toBeHidden();
  });

  test('selected language persists after reloading login', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /Hindi/);
    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('first-visit dialog can be dismissed with its close button', async ({ page }) => {
    await openLogin(page);
    const dialog = page.getByRole('dialog');
    const heading = languageDialogHeading(page);
    await expect(heading).toBeVisible();
    await dialog.getByRole('button', { name: /close/i }).click();

    await expect(heading).toBeHidden();
    await expect(page.getByRole('form', { name: 'Login form' })).toBeVisible();
  });

  test('Escape dismisses the first-visit language dialog', async ({ page }) => {
    await openLogin(page);
    const heading = languageDialogHeading(page);
    await expect(heading).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(heading).toBeHidden();
  });

  test('header language control reopens the dialog after a language is selected', async ({
    page,
  }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);
    await page.getByRole('button', { name: 'Language: English' }).click();

    const heading = languageDialogHeading(page);
    await expect(heading).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: /Hindi/ }).click();
    await expect(heading).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  });

  test('changing language keeps the login draft intact', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);
    await page.locator('#email').fill('farmer@example.test');
    await page.locator('#password').fill('safe-test-password');
    await page.getByRole('button', { name: 'Language: English' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Hindi/ }).click();

    await expect(page.locator('#email')).toHaveValue('farmer@example.test');
    await expect(page.locator('#password')).toHaveValue('safe-test-password');
  });

  test('login form exposes labeled fields and submit action', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);

    const form = page.getByRole('form', { name: 'Login form' });
    await expect(form.getByLabel('Email')).toBeVisible();
    await expect(form.getByRole('textbox', { name: 'Password', exact: true })).toBeVisible();
    await expect(form.getByTestId('login-button')).toBeVisible();
  });

  test('login remains accessible before and after validation errors', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);

    const form = page.getByRole('form', { name: 'Login form' });
    const scan = () => new AxeBuilder({ page }).include('form').analyze();
    expect((await scan()).violations).toEqual([]);

    await form.getByTestId('login-button').click();
    await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email')).toHaveAttribute('aria-describedby', 'email-error');
    await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#password')).toHaveAttribute('aria-describedby', 'password-error');
    await expect(form.getByRole('alert')).toHaveCount(2);
    expect((await scan()).violations).toEqual([]);
  });

  test('keyboard navigation exposes a visible focus indicator on the password field', async ({
    page,
  }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);

    await page.locator('#email').focus();
    await page.keyboard.press('Tab');

    const focusState = await page.locator('#password').evaluate((element) => {
      const style = window.getComputedStyle(element);
      return {
        focused: element.matches(':focus-visible'),
        indicator: style.boxShadow !== 'none' && style.boxShadow !== '',
      };
    });
    expect(focusState).toEqual({ focused: true, indicator: true });
  });

  test('empty login is client-validated without sending an auth request', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);
    let authRequests = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/auth/login')) {
        authRequests += 1;
      }
    });

    await page.getByTestId('login-button').click();
    await expect(page.locator('#email-error')).toBeVisible();
    await expect(page.locator('#password-error')).toBeVisible();
    expect(authRequests).toBe(0);
  });

  test('malformed email is rejected before an auth request', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);
    let authRequests = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/auth/login')) {
        authRequests += 1;
      }
    });

    await page.locator('#email').fill('not-an-email');
    await page.locator('#password').fill('safe-test-password');
    await page.getByTestId('login-button').click();

    await expect(page.locator('#email-error')).toBeVisible();
    expect(authRequests).toBe(0);
  });

  test('password is masked by default', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);

    await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  });

  test('password visibility can be toggled on and off', async ({ page }) => {
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);
    await page.locator('#password').fill('safe-test-password');

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
    await expect(page.locator('#password')).toHaveValue('safe-test-password');

    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  });

  test('login form fits a mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openLogin(page);
    await chooseInitialLanguage(page, /English/);

    await expect(page.locator('#email')).toBeVisible();
    await expect(page.getByTestId('login-button')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });
});
