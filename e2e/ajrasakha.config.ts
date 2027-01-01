import { defineConfig, devices } from '@playwright/test';
import fs from 'fs';

const localChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  (fs.existsSync(localChrome) ? localChrome : undefined);

export default defineConfig({
  testDir: './ajrasakha-specs',
  outputDir: './ajrasakha-results',

  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 180_000,

  expect: {
    timeout: 15_000,
  },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'ajrasakha-report' }],
  ],

  use: {
    baseURL: 'http://localhost:3090',
    browserName: 'chromium',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    navigationTimeout: 30_000,
    actionTimeout: 30_000,
    permissions: ['microphone'],
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
      ...(executablePath ? { executablePath } : {}),
    },
  },

  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-pixel-5',
      use: { ...devices['Pixel 5'] },
    },
  ],
});