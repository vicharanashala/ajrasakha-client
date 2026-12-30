import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import type { Page, Route } from '@playwright/test';

function readEnvFile(fileName: string): Record<string, string> {
  const filePath = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(filePath)) {
    return {};
  }
  return Object.fromEntries(
    fs
      .readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => /^[^#][^=]+=/.test(line))
      .map((line) => {
        const separator = line.indexOf('=');
        return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
      }),
  );
}

const resetSessionsForPages = new WeakSet<Page>();

function assertDedicatedTestDatabase(rootEnv: Record<string, string>, e2eEnv: Record<string, string>): string {
  const mongoUri = rootEnv.MONGO_URI;
  const markerDatabase = e2eEnv.E2E_MONGO_DATABASE?.trim();

  if (!mongoUri) {
    throw new Error('MONGO_URI is missing; refusing MongoDB session deletion');
  }
  if (!markerDatabase) {
    throw new Error(
      'E2E_MONGO_DATABASE is missing from .env.e2e; refusing MongoDB session deletion',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(mongoUri);
  } catch {
    throw new Error('MONGO_URI is malformed; refusing MongoDB session deletion');
  }

  const hostname = parsed.hostname.toLowerCase();
  const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1']);
  if (!loopbackHosts.has(hostname)) {
    throw new Error('MONGO_URI is not on a loopback host; refusing MongoDB session deletion');
  }

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '');
  if (!databaseName) {
    throw new Error('MONGO_URI has no database name; refusing MongoDB session deletion');
  }
  if (databaseName !== markerDatabase) {
    throw new Error(
      'Configured MongoDB database does not match E2E_MONGO_DATABASE; refusing session deletion',
    );
  }

  return mongoUri;
}

async function resetTestAccountSession(): Promise<void> {
  const rootEnv = readEnvFile('.env');
  const e2eEnv = readEnvFile('.env.e2e');
  const email = e2eEnv.E2E_TEST_USER_EMAIL;
  if (!email) {
    throw new Error('E2E_TEST_USER_EMAIL is missing; refusing MongoDB session deletion');
  }
  const mongoUri = assertDedicatedTestDatabase(rootEnv, e2eEnv);

  const connection = mongoose.createConnection(mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    await connection.asPromise();
    const db = connection.db;
    if (!db) {
      throw new Error('MongoDB connection is not initialized');
    }
    const user = await db.collection('users').findOne(
      { email },
      { projection: { _id: 1 } },
    );
    if (user) {
      await db.collection('sessions').deleteMany({ user: user._id });
    }
  } finally {
    await connection.close();
  }
}

export async function closeLanguageDialog(page: Page): Promise<void> {
  const languageDialog = page.getByRole('dialog', { name: /Select Language/i });
  try {
    await languageDialog.waitFor({ state: 'visible', timeout: 5000 });
  } catch {
    return;
  }

  const accessibleClose = languageDialog.locator('button[aria-label]').first();
  const closeButton =
    (await accessibleClose.count()) > 0
      ? accessibleClose
      : languageDialog.getByRole('button').first();
  await closeButton.click({ timeout: 5000 });
  await languageDialog.waitFor({ state: 'hidden', timeout: 5000 });
}

export async function gotoLogin(page: Page): Promise<void> {
  const startupConfigResponse = page.waitForResponse(
    (response) => response.url().includes('/api/config'),
  );

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  const response = await startupConfigResponse;

  if (!response.ok()) {
    throw new Error(
      `Startup configuration request failed with HTTP ${response.status()} for /api/config`,
    );
  }

  const startupConfig = await response.json();
  if (startupConfig.emailLoginEnabled !== true) {
    throw new Error(
      'Startup configuration returned emailLoginEnabled=false; email login is not enabled',
    );
  }

  await closeLanguageDialog(page);
  await page.getByRole('textbox', { name: 'Email' }).waitFor({
    state: 'visible',
    timeout: 10000,
  });
}

export async function acceptTermsIfVisible(page: Page): Promise<void> {
  const accept = page.getByRole('button', { name: 'I accept' });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click();
  }
}

export async function openChat(page: Page): Promise<void> {
  if (!resetSessionsForPages.has(page)) {
    await resetTestAccountSession();
    resetSessionsForPages.add(page);
  }
  const e2eEnv = readEnvFile('.env.e2e');
  if (!e2eEnv.E2E_TEST_USER_EMAIL || !e2eEnv.E2E_TEST_USER_PASSWORD) {
    throw new Error('Dedicated E2E credentials are missing; refusing login');
  }
  await gotoLogin(page);

  const email = page.getByRole('textbox', { name: 'Email' });
  if (await email.isVisible().catch(() => false)) {
    await email.fill(e2eEnv.E2E_TEST_USER_EMAIL);
    await page.getByRole('textbox', { name: 'Password' }).fill(e2eEnv.E2E_TEST_USER_PASSWORD);
    await page.getByTestId('login-button').click();
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30000 });
  }

  await closeLanguageDialog(page);
  await acceptTermsIfVisible(page);
  const later = page.getByRole('button', { name: 'Later' });
  if (await later.isVisible().catch(() => false)) {
    await later.click();
  }
  await page.getByTestId('text-input').waitFor({ state: 'visible' });
}

export async function mockChatResponse(
  page: Page,
  assistantText: string,
  userText = 'AjraSakha test query',
): Promise<void> {
  await page.route(/\/api\/agents\/chat(?:\/|$)/, async (route: Route) => {
    await fulfillMockChatResponse(route, userText, assistantText);
  });
}

export async function fulfillMockChatResponse(
  route: Route,
  userText: string,
  assistantText: string,
  title = 'Mocked AjraSakha response',
): Promise<void> {
  const suffix = Date.now().toString(36);
  const conversationId = `mock-conversation-${suffix}`;
  const userMessageId = `mock-user-${suffix}`;
  const responseMessageId = `mock-assistant-${suffix}`;
  const requestMessage = {
    messageId: userMessageId,
    conversationId,
    parentMessageId: '00000000-0000-0000-0000-000000000000',
    isCreatedByUser: true,
    text: userText,
  };
  const responseMessage = {
    messageId: responseMessageId,
    conversationId,
    parentMessageId: userMessageId,
    isCreatedByUser: false,
    text: assistantText,
    content: [{ type: 'text', text: { value: assistantText } }],
    endpoint: 'agents',
    model: 'ajrasakha_agent',
  };
  const payload = {
    final: true,
    conversation: {
      conversationId,
      endpoint: 'agents',
      model: 'ajrasakha_agent',
      title,
    },
    title,
    requestMessage,
    responseMessage,
  };

  await route.fulfill({
    status: 200,
    contentType: 'text/event-stream',
    headers: { 'Cache-Control': 'no-cache' },
    body: `event: message\ndata: ${JSON.stringify(payload)}\n\n`,
  });
}

export async function submitText(page: Page, text: string): Promise<void> {
  const input = page.getByTestId('text-input');
  await input.fill(text);
  await page.getByTestId('send-button').click();
}
