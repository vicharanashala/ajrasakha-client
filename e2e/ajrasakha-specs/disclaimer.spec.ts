import { test, expect } from '@playwright/test';
import { openChat, submitText, mockChatResponse } from '../ajrasakha-helpers';

const disclaimer = 'It will be processed within 2 hours. Please ask the same query after 2 hours.';

test.describe('Two-hour expert-review disclaimer', () => {
  test('DISC-001: unknown Hindi answer includes expert-review text', async ({ page }) => {
    await mockChatResponse(page, `जानकारी उपलब्ध नहीं है। ${disclaimer}`);
    await openChat(page);
    await submitText(page, 'एक बहुत दुर्लभ फसल समस्या बताएं');
    await expect(page.getByText(/within 2 hours|2 घंटे/i)).toBeVisible();
  });

  test('DISC-002: unknown English answer includes ask-after-two-hours instruction', async ({ page }) => {
    await mockChatResponse(page, `No matching approved source was found. ${disclaimer}`);
    await openChat(page);
    await submitText(page, 'What is the approved answer for this rare pest?');
    await expect(page.getByText(/Please ask the same query after 2 hours/)).toBeVisible();
  });

  test('DISC-003: expert transfer phrase is visible', async ({ page }) => {
    await mockChatResponse(page, 'Your query has been transferred to an expert. It will be processed within 2 hours.');
    await openChat(page);
    await submitText(page, 'This answer is outside the available sources');
    await expect(page.getByText(/transferred to an expert/i)).toBeVisible();
  });

  test('DISC-004: disclaimer remains attached to the relevant assistant message', async ({ page }) => {
    await mockChatResponse(page, `The requested data is unavailable. ${disclaimer}`);
    await openChat(page);
    await submitText(page, 'Can you find an exact unsupported advisory?');
    await expect(page.getByText(/requested data is unavailable/i)).toBeVisible();
    await expect(page.getByText(/2 hours/)).toBeVisible();
  });

  test('DISC-005: known-answer mock does not add expert-disclaimer text', async ({ page }) => {
    await mockChatResponse(page, 'Use the local soil testing recommendation.');
    await openChat(page);
    await submitText(page, 'What is the standard soil test process?');
    await expect(page.getByText(/soil testing recommendation/)).toBeVisible();
    await expect(page.getByText(/Please ask the same query after 2 hours/)).not.toBeVisible();
  });
});
