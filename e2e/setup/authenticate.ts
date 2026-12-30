import { chromium } from '@playwright/test';
import type { FullConfig, Page } from '@playwright/test';
import type { User } from '../types';

const timeout = 30_000;

async function login(page: Page, user: Pick<User, 'email' | 'password'>) {
  await page.locator('input[name="email"]').fill(user.email);
  await page.locator('input[name="password"]').fill(user.password);
  await page.locator('input[name="password"]').press('Enter');
}

async function authenticate(config: FullConfig, user: Pick<User, 'email' | 'password'>) {
  const { baseURL, storageState } = config.projects[0].use;
  if (!baseURL || typeof storageState !== 'string') {
    throw new Error('E2E baseURL and storageState must be configured.');
  }

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    await context.addInitScript(() => {
      localStorage.setItem('navVisible', 'true');
      localStorage.setItem('lang_selected', 'true');
    });
    await page.goto(new URL('/login', baseURL).toString(), { timeout });

    await login(page, user);
    await page.waitForURL(new URL('/c/new', baseURL).toString(), { timeout });

    await context.storageState({ path: storageState });
  } finally {
    await browser.close();
  }
}

export default authenticate;
