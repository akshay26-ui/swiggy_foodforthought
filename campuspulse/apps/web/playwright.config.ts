import { defineConfig, devices } from '@playwright/test';

const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const API_BASE_URL = process.env.E2E_API_URL ?? 'http://localhost:4000';
const SKIP_WEB_SERVER = process.env.E2E_SKIP_WEB_SERVER === 'true';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: SKIP_WEB_SERVER
    ? undefined
    : [
        {
          command: 'npm run dev --workspace=@campuspulse/api',
          cwd: '../..',
          url: `${API_BASE_URL}/health/db`,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
        },
        {
          command: 'npm run dev --workspace=@campuspulse/web',
          cwd: '../..',
          url: WEB_BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
        },
      ],
});
