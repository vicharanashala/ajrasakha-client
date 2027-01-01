import { test, expect } from '@playwright/test';
import { openChat, submitText, mockChatResponse } from '../ajrasakha-helpers';

test.describe('Voice and speech submission', () => {
  test('VOICE-001: Voice tab is selectable', async ({ page }) => {
    await openChat(page);
    await page.getByRole('tab', { name: 'Voice' }).click();
    await expect(page.getByRole('tab', { name: 'Voice' })).toHaveAttribute('aria-selected', 'true');
  });

  test('VOICE-002: microphone control is available', async ({ page }) => {
    await openChat(page);
    await page.getByRole('tab', { name: 'Voice' }).click();
    await expect(page.getByRole('button', { name: /microphone/i })).toBeVisible();
  });

  test('VOICE-003: external STT endpoint can be mocked and returns transcript', async ({ page }) => {
    await page.route(/\/api\/files\/speech\/stt/, async (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ text: 'धान में सिंचाई कब करें?' }),
      }),
    );
    await openChat(page);
    await page.getByRole('tab', { name: 'Voice' }).click();
    const transcript = await page.evaluate(async () => {
      const form = new FormData();
      form.append('audio', new Blob(['voice-fixture'], { type: 'audio/webm' }), 'voice.webm');
      const response = await fetch('/api/files/speech/stt', { method: 'POST', body: form });
      return response.json();
    });
    expect(transcript).toEqual({ text: 'धान में सिंचाई कब करें?' });
  });

  test('VOICE-004: mocked transcribed Hindi query can be submitted', async ({ page }) => {
    await mockChatResponse(page, 'धान की सिंचाई मौसम और मिट्टी देखकर करें।');
    await openChat(page);
    await submitText(page, 'धान में सिंचाई कब करें?');
    await expect(page.getByText(/धान की सिंचाई मौसम/)).toBeVisible();
  });

  test('VOICE-005: voice mode does not remove text fallback', async ({ page }) => {
    await openChat(page);
    await page.getByRole('tab', { name: 'Voice' }).click();
    await page.getByRole('tab', { name: 'Text' }).click();
    await expect(page.getByTestId('text-input')).toBeVisible();
  });
});
