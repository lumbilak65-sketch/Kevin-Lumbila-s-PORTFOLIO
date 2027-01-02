import { defineConfig, devices } from '@playwright/test';
const executablePath = process.env.CHROMIUM_PATH || undefined, PORT = 3100;
export default defineConfig({
  testDir: 'e2e', workers: 1, timeout: 60_000, retries: process.env.CI ? 1 : 0, reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, launchOptions: { executablePath }, trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /hosted/ }],
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI, env: { DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5433/career_test', BETTER_AUTH_SECRET: 'end-to-end-secret-end-to-end-secret', BETTER_AUTH_URL: `http://localhost:${PORT}`, CRON_SECRET: 'end-to-end-cron-secret', AUTH_RATE_LIMIT: 'off' } },
});
