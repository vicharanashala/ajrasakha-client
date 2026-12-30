import { test, expect } from '@playwright/test';
import { openChat, submitText, mockChatResponse } from '../ajrasakha-helpers';

test.describe('Hindi query handling', () => {
  test('HIN-001: submits Hindi rice query and renders Hindi response', async ({ page }) => {
    await mockChatResponse(page, 'धान की सिंचाई के लिए खेत में जल निकासी रखें।');
    await openChat(page);
    await submitText(page, 'धान की सिंचाई कैसे करें?');
    await expect(page.getByText(/धान की सिंचाई के लिए/)).toBeVisible();
  });

  test('HIN-002: submits Hindi wheat query and renders response', async ({ page }) => {
    await mockChatResponse(page, 'गेहूं में पहली सिंचाई रोपाई के 20-25 दिन बाद करें।');
    await openChat(page);
    await submitText(page, 'गेहूं में पहली सिंचाई कब करें?');
    await expect(page.getByText(/गेहूं में पहली सिंचाई/)).toBeVisible();
  });

  test('HIN-003: submits Hindi soil query and renders response', async ({ page }) => {
    await mockChatResponse(page, 'मिट्टी की जांच से NPK और pH की स्थिति पता चलती है।');
    await openChat(page);
    await submitText(page, 'मिट्टी की जांच क्यों जरूरी है?');
    await expect(page.getByText(/मिट्टी की जांच से/)).toBeVisible();
  });

  test('HIN-004: submits Hindi pest query and renders response', async ({ page }) => {
    await mockChatResponse(page, 'पहले पीले पत्तों की फोटो और फसल अवस्था बताएं।');
    await openChat(page);
    await submitText(page, 'पत्तियां पीली हो रही हैं।');
    await expect(page.getByText(/पीले पत्तों की फोटो/)).toBeVisible();
  });

  test('HIN-005: submits Hinglish query and renders Hinglish response', async ({ page }) => {
    await mockChatResponse(page, 'Aap मिट्टी test करवाएं और organic matter बढ़ाएं।');
    await openChat(page);
    await submitText(page, 'Mitti ki quality kaise improve kare?');
    await expect(page.getByText(/मिट्टी test करवाएं/)).toBeVisible();
  });

  test('HIN-006: Hindi follow-up remains in the active chat', async ({ page }) => {
    await mockChatResponse(page, 'हां, पिछले उत्तर के बाद सिंचाई का समय मौसम के अनुसार बदलें।');
    await openChat(page);
    await submitText(page, 'फिर सिंचाई कब करनी चाहिए?');
    await expect(page.getByText(/पिछले उत्तर के बाद/)).toBeVisible();
  });
});
