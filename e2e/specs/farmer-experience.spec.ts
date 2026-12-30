import { expect, test } from '@playwright/test';
import type { Route } from '@playwright/test';

const chatUrl = '/c/new';
const agentRequest = (url: string) => url.includes('/api/agents');

async function setChatLanguage(page: import('@playwright/test').Page, locale: 'en-US' | 'hi-IN') {
  const currentLocale = await page.locator('html').getAttribute('lang');
  if (currentLocale === locale) {
    return;
  }

  await page.getByTestId('nav-user').click();
  await page
    .getByText(currentLocale === 'hi-IN' ? 'सेटिंग्स' : 'Settings', { exact: true })
    .click();
  await page
    .getByRole('combobox', { name: currentLocale === 'hi-IN' ? 'भाषा' : 'Language' })
    .click();
  await page.getByRole('option', { name: locale === 'hi-IN' ? 'हिन्दी' : 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
}

async function fulfillMockResponse(
  route: Route,
  question: string,
  answer: string,
  includePopTool = false,
) {
  const conversationId = '00000000-0000-4000-8000-000000000020';
  const requestMessage = {
    messageId: `${conversationId}-user`,
    conversationId,
    parentMessageId: null,
    text: question,
    isCreatedByUser: true,
    content: [{ type: 'text', text: question }],
  };
  const responseMessage = {
    messageId: `${conversationId}-assistant`,
    conversationId,
    parentMessageId: requestMessage.messageId,
    text: answer,
    isCreatedByUser: false,
    content: [
      ...(includePopTool
        ? [
            {
              type: 'tool_call',
              tool_call: {
                name: 'get_context_from_package_of_practices',
                id: 'mock-pop-tool-call',
              },
            },
          ]
        : []),
      { type: 'text', text: answer },
    ],
  };

  return route.fulfill({
    status: 200,
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    body: `event: message\ndata: ${JSON.stringify({
      final: true,
      conversation: { conversationId },
      requestMessage,
      responseMessage,
      runMessages: [requestMessage, responseMessage],
    })}\n\n`,
  });
}

test.describe('Farmer chat experience', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(chatUrl);
  });

  test('empty and whitespace-only drafts are not submitted', async ({ page }) => {
    const input = page.getByTestId('text-input');
    const send = page.getByTestId('send-button');
    let agentRequests = 0;
    page.on('request', (request) => {
      if (agentRequest(request.url())) {
        agentRequests += 1;
      }
    });

    await expect(send).toBeDisabled();
    await input.fill('   ');
    await expect(send).toBeEnabled();
    await send.click();

    await expect(input).toHaveValue('   ');
    expect(agentRequests).toBe(0);
  });

  test('suggested question uses chat submission and disables while generating', async ({
    page,
  }) => {
    let releaseResponse!: () => void;
    let markRequestStarted!: () => void;
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    const requestStarted = new Promise<void>((resolve) => {
      markRequestStarted = resolve;
    });

    await page.route('**/api/agents**', async (route) => {
      markRequestStarted();
      await responseGate;
      await route.fulfill({ status: 503, body: 'Agent service unavailable' });
    });

    const section = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: /common questions/i }) });
    const suggestion = section.getByRole('button').first();
    const request = page.waitForRequest((item) => agentRequest(item.url()));

    await suggestion.click();
    await Promise.all([request, requestStarted]);
    await expect(suggestion).toBeDisabled();

    releaseResponse();
    await expect(suggestion).toBeEnabled();
  });

  test('server errors keep the submitted question and show an error response', async ({ page }) => {
    await page.route('**/api/agents**', (route) =>
      route.fulfill({ status: 503, body: 'Agent service unavailable' }),
    );

    const question = 'How can I protect wheat from yellow rust?';
    const responsePromise = page.waitForResponse((response) => agentRequest(response.url()));
    await page.getByTestId('text-input').fill(question);
    await page.getByTestId('send-button').click();

    const response = await responsePromise;
    expect(response.status()).toBe(503);
    await expect(page.getByText(question, { exact: true })).toBeVisible();
    await expect(
      page.getByText('Error connecting to server, try refreshing the page.'),
    ).toBeVisible();
  });

  test('network failures are rendered as recoverable chat errors', async ({ page }) => {
    await page.route('**/api/agents**', (route) => route.abort());

    const requestFailed = page.waitForEvent('requestfailed', (request) =>
      agentRequest(request.url()),
    );
    await page.getByTestId('text-input').fill('My crop leaves are turning yellow.');
    await page.getByTestId('send-button').click();
    await requestFailed;

    await expect(
      page.getByText('Error connecting to server, try refreshing the page.'),
    ).toBeVisible();
  });

  test('conversation-load errors expose a retry action', async ({ page }) => {
    const conversationId = '00000000-0000-4000-8000-000000000001';
    let attempts = 0;
    await page.route(`**/api/messages/${conversationId}*`, async (route) => {
      attempts += 1;
      await route.fulfill({ status: 503, body: 'Message history unavailable' });
    });

    await page.goto(`/c/${conversationId}`);
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    const retry = alert.getByRole('button');
    await expect(retry).toBeEnabled();
    await retry.click();
    await expect.poll(() => attempts).toBe(2);
  });

  test('language can switch between Hindi and English', async ({ page }) => {
    await page.getByTestId('nav-user').click();
    await page.getByText('Settings', { exact: true }).click();

    const selector = page.getByRole('combobox', { name: 'Language' });
    await selector.click();
    await page.getByRole('option', { name: 'हिन्दी' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');

    await page.getByRole('combobox', { name: 'भाषा' }).click();
    await page.getByRole('option', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
  });

  test('selected language persists after reload', async ({ page }) => {
    await page.getByTestId('nav-user').click();
    await page.getByText('Settings', { exact: true }).click();
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'हिन्दी' }).click();

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  });

  test('unsupported browser speech recognition shows an accessible error', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'SpeechRecognition', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(window, 'webkitSpeechRecognition', {
        configurable: true,
        value: undefined,
      });
    });
    await page.reload();

    const modeGroup = page.getByRole('group', { name: 'Input mode' });
    await modeGroup.getByRole('button', { name: 'Voice' }).click();
    await page.getByRole('button', { name: /microphone/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();
  });

  test('voice and text modes preserve an unsent draft', async ({ page }) => {
    const input = page.getByTestId('text-input');
    await input.fill('I need help with irrigation.');

    const modeGroup = page.getByRole('group', { name: 'Input mode' });
    await modeGroup.getByRole('button', { name: 'Voice' }).click();
    await modeGroup.getByRole('button', { name: 'Text' }).click();

    await expect(input).toHaveValue('I need help with irrigation.');
  });
});

test.describe('Farmer chat responsive layouts', () => {
  for (const viewport of [
    { name: 'mobile', width: 360, height: 800 },
    { name: 'large mobile', width: 430, height: 900 },
    { name: 'tablet', width: 768, height: 1024 },
  ]) {
    test(`${viewport.name} layout keeps the composer visible without horizontal overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(chatUrl);

      await expect(page.getByTestId('text-input')).toBeVisible();
      await expect(page.getByTestId('send-button')).toBeVisible();
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
    });
  }

  test('mobile question submission reaches the chat endpoint', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(chatUrl);
    await page.route('**/api/agents**', (route) =>
      route.fulfill({ status: 503, body: 'Agent service unavailable' }),
    );

    const question = 'When should I irrigate wheat?';
    const request = page.waitForRequest((item) => agentRequest(item.url()));
    await page.getByTestId('text-input').fill(question);
    await page.getByTestId('send-button').click();

    const submittedRequest = await request;
    expect(submittedRequest.method()).toBe('POST');
    await expect(page.getByText(question, { exact: true })).toBeVisible();
  });
});

test.describe('Farmer response, language, and voice flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(chatUrl);
  });

  for (const response of [
    {
      language: 'English',
      locale: 'en-US' as const,
      question: 'How should I handle yellowing wheat leaves?',
      answer: 'Mocked English UI output; not farming advice.',
    },
    {
      language: 'Hindi',
      locale: 'hi-IN' as const,
      question: 'गेहूँ के पीले पत्तों के लिए क्या करें?',
      answer: 'यह केवल UI जाँच के लिए नकली उत्तर है, खेती की सलाह नहीं।',
    },
  ]) {
    test(`mocked ${response.language} query keeps its response language when UI language changes`, async ({
      page,
    }) => {
      await setChatLanguage(page, response.locale);
      await page.route('**/api/agents**', (route) =>
        fulfillMockResponse(route, response.question, response.answer),
      );

      await page.getByTestId('text-input').fill(response.question);
      await page.getByTestId('send-button').click();
      await expect(page.getByText(response.question, { exact: true })).toBeVisible();
      await expect(page.getByText(response.answer, { exact: true })).toBeVisible();

      await setChatLanguage(page, response.locale === 'hi-IN' ? 'en-US' : 'hi-IN');
      await expect(page.getByText(response.answer, { exact: true })).toBeVisible();
    });
  }

  for (const disclaimer of [
    {
      language: 'English',
      locale: 'en-US' as const,
      question: 'Can you find guidance for this crop?',
      firstPhrase: /transferred to an expert/,
      timingPhrase: /ask the same query after 2 hours/,
    },
    {
      language: 'Hindi',
      locale: 'hi-IN' as const,
      question: 'क्या इस फसल के लिए मार्गदर्शन उपलब्ध है?',
      firstPhrase: /कृषि विशेषज्ञ को भेज दिया गया है/,
      timingPhrase: /2 घंटे बाद/,
    },
  ]) {
    test(`mocked PoP result displays the localized two-hour follow-up copy in ${disclaimer.language}`, async ({
      page,
    }) => {
      await setChatLanguage(page, disclaimer.locale);
      await page.route('**/api/agents**', (route) =>
        fulfillMockResponse(
          route,
          disclaimer.question,
          'Mocked assistant prose hidden by the PoP display rule.',
          true,
        ),
      );

      await page.getByTestId('text-input').fill(disclaimer.question);
      await page.getByTestId('send-button').click();
      await expect(page.getByText(disclaimer.firstPhrase)).toBeVisible();
      await expect(page.getByText(disclaimer.timingPhrase)).toBeVisible();
      await expect(
        page.getByText('Mocked assistant prose hidden by the PoP display rule.', { exact: true }),
      ).toHaveCount(0);
    });
  }

  test('mobile Enter submission displays a mocked assistant response', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const question = 'When should I water wheat?';
    const answer = 'Mocked mobile UI output; not farming advice.';
    await page.route('**/api/agents**', (route) => fulfillMockResponse(route, question, answer));

    const input = page.getByTestId('text-input');
    await input.fill(question);
    await input.press('Enter');

    await expect(page.getByText(question, { exact: true })).toBeVisible();
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
  });

  test('a later submission recovers after a mocked agent server error', async ({ page }) => {
    let postAttempts = 0;
    const recoveryQuestion = 'Mocked recovery query';
    const recoveryAnswer = 'Mocked recovery response; not farming advice.';

    await page.route('**/api/agents**', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      postAttempts += 1;
      if (postAttempts === 1) {
        await route.fulfill({ status: 503, body: 'Agent service unavailable' });
        return;
      }
      await fulfillMockResponse(route, recoveryQuestion, recoveryAnswer);
    });

    const input = page.getByTestId('text-input');
    await input.fill('Temporary outage query');
    await page.getByTestId('send-button').click();
    await expect(
      page.getByText('Error connecting to server, try refreshing the page.'),
    ).toBeVisible();

    await input.fill(recoveryQuestion);
    await page.getByTestId('send-button').click();
    await expect(page.getByText(recoveryAnswer, { exact: true })).toBeVisible();
    expect(postAttempts).toBe(2);
  });

  test('mocked browser speech transcript can be submitted as a farmer query', async ({ page }) => {
    const transcript = 'Mocked speech transcript for UI testing';
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((mockTranscript) => {
      class MockSpeechRecognition extends EventTarget {
        continuous = false;
        interimResults = false;
        lang = '';
        onresult:
          | ((event: {
              resultIndex: number;
              results: Array<Array<{ transcript: string }> & { isFinal: boolean }>;
            }) => void)
          | null = null;
        onend: (() => void) | null = null;
        onerror: ((event: { error: string }) => void) | null = null;

        start() {}

        stop() {
          window.setTimeout(() => {
            const result = Object.assign([{ transcript: mockTranscript }], { isFinal: true });
            this.onresult?.({ resultIndex: 0, results: [result] });
            this.onend?.();
          });
        }

        abort() {
          this.onend?.();
        }
      }

      Object.defineProperty(window, 'SpeechRecognition', {
        configurable: true,
        value: MockSpeechRecognition,
      });
    }, transcript);
    await page.reload();
    await page.route('**/api/agents**', (route) =>
      route.fulfill({ status: 503, body: 'Agent service unavailable' }),
    );

    const modeGroup = page.getByRole('group', { name: 'Input mode' });
    await modeGroup.getByRole('button', { name: 'Voice' }).click();
    const microphone = page.locator('#audio-recorder');
    await microphone.click();
    await expect(microphone).toHaveAttribute('aria-pressed', 'true');
    await microphone.click();

    const input = page.getByTestId('text-input');
    await expect(input).toHaveValue(transcript);
    await expect(page.getByTestId('send-button')).toBeVisible();
    const requestPromise = page.waitForRequest(
      (request) => agentRequest(request.url()) && request.method() === 'POST',
    );
    await page.getByTestId('send-button').click();
    const request = await requestPromise;
    expect(request.postData()).toContain(transcript);
  });
});
