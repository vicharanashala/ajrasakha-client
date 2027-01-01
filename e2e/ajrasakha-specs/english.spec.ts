import { test, expect } from '@playwright/test';
import { openChat, submitText, mockChatResponse } from '../ajrasakha-helpers';

test.describe('English query handling', () => {
  test('ENG-001: submits rice English query', async ({ page }) => {
    await mockChatResponse(page, 'Maintain 2–5 cm standing water in rice after transplanting.');
    await openChat(page);
    await submitText(page, 'How much water should remain in my rice field?');
    await expect(page.getByText(/2–5 cm standing water/)).toBeVisible();
  });

  test('ENG-002: submits wheat English query', async ({ page }) => {
    await mockChatResponse(page, 'Apply the first wheat irrigation at crown root initiation.');
    await openChat(page);
    await submitText(page, 'When should I irrigate wheat?');
    await expect(page.getByText(/crown root initiation/)).toBeVisible();
  });

  test('ENG-003: submits soil English query', async ({ page }) => {
    await mockChatResponse(page, 'A soil test identifies nitrogen, phosphorus, potassium and pH.');
    await openChat(page);
    await submitText(page, 'Why should I test soil?');
    await expect(page.getByText(/nitrogen, phosphorus, potassium and pH/)).toBeVisible();
  });

  test('ENG-004: submits mandi price English query', async ({ page }) => {
    await mockChatResponse(page, 'Provide your district and nearest mandi for a local price check.');
    await openChat(page);
    await submitText(page, 'What is the latest wheat price near my mandi?');
    await expect(page.getByText(/district and nearest mandi/)).toBeVisible();
  });

  test('ENG-004B: submits pest English query', async ({ page }) => {
    await mockChatResponse(page, 'Inspect the affected leaves and confirm the pest stage before spraying.');
    await openChat(page);
    await submitText(page, 'What should I do for yellow spots on cotton leaves?');
    await expect(page.getByText(/pest stage before spraying/)).toBeVisible();
  });

  test('ENG-005: submits English follow-up', async ({ page }) => {
    await mockChatResponse(page, 'Based on the previous response, repeat the soil test after corrective actions.');
    await openChat(page);
    await submitText(page, 'What should I do next?');
    await expect(page.getByText(/previous response.*corrective actions/i)).toBeVisible();
  });
});
