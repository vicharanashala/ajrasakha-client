import { test, expect } from '@playwright/test';
import { fulfillMockChatResponse, openChat, submitText } from '../ajrasakha-helpers';

test.describe('Empty, network and server error handling', () => {
  test('ERR-001: empty query cannot be submitted', async ({ page }) => {
    await openChat(page);
    await expect(page.getByTestId('text-input')).toHaveValue('');
    await expect(page.getByTestId('send-button')).toBeDisabled();
  });

  test('ERR-002: whitespace-only query cannot be submitted', async ({ page }) => {
    await openChat(page);
    await page.getByTestId('text-input').fill('   ');
    await expect(page.getByTestId('text-input')).toHaveValue('   ');
    await expect(page.getByTestId('send-button')).toBeDisabled();
  });

  test('ERR-003: network failure renders an error message', async ({ page }) => {
    await page.route(/\/api\/agents\/chat(?:\/|$)/, (route) => route.abort('failed'));
    await openChat(page);
    await submitText(page, 'Network failure test');
    await expect(page.getByText(/error connecting|connection|network/i)).toBeVisible();
  });

  test('ERR-004: 500 server error is surfaced', async ({ page }) => {
    await page.route(/\/api\/agents\/chat(?:\/|$)/, (route) =>
      route.fulfill({
        status: 500,
        contentType: 'text/event-stream',
        body: `event: error\ndata: ${JSON.stringify({ error: 'Mocked server error' })}\n\n`,
      }),
    );
    await openChat(page);
    await submitText(page, 'Server error test');
    await expect(page.getByText(/server error|mocked|try again/i)).toBeVisible();
  });

  test('ERR-005: timed-out chat request renders retryable state', async ({ page }) => {
    await page.route(/\/api\/agents\/chat(?:\/|$)/, (route) => route.abort('timedout'));
    await openChat(page);
    await submitText(page, 'Timeout test');
    await expect(page.getByText(/error|timeout|try again/i)).toBeVisible();
  });

  test('ERR-006: a successful request works after a failed network request', async ({ page }) => {
    let failedOnce = false;
    await page.route(/\/api\/agents\/chat(?:\/|$)/, async (route) => {
      if (!failedOnce) {
        failedOnce = true;
        await route.abort('failed');
        return;
      }
      await fulfillMockChatResponse(route, 'Second request', 'Recovered successfully.', 'Recovery');
    });
    await openChat(page);
    await submitText(page, 'First request');
    await expect(page.getByText(/error|connection/i)).toBeVisible();
    await submitText(page, 'Second request');
    await expect(page.getByText('Recovered successfully.')).toBeVisible();
  });
});
