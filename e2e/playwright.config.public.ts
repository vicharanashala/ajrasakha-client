import { defineConfig } from '@playwright/test';
import mainConfig from './playwright.config';

export default defineConfig({
  ...mainConfig,
  globalSetup: undefined,
  globalTeardown: undefined,
  testMatch: /public-login\.spec\.ts/,
  use: {
    ...mainConfig.use,
    storageState: undefined,
  },
});
