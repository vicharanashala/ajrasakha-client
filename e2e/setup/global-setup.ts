import type { FullConfig } from '@playwright/test';
import authenticate from './authenticate';

async function globalSetup(config: FullConfig) {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Set E2E_USER_EMAIL and E2E_USER_PASSWORD for an approved, dedicated E2E account.',
    );
  }

  const user = {
    email,
    password,
  };

  await authenticate(config, user);
}

export default globalSetup;
