import { existsSync } from 'node:fs';
import type { FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  const storageState = config.projects[0].use.storageState;
  if (typeof storageState !== 'string' || !existsSync(storageState)) {
    throw new Error(
      'Missing authenticated E2E session. Run `npm run e2e:login` and sign in normally with a dedicated E2E account.',
    );
  }
}

export default globalSetup;
