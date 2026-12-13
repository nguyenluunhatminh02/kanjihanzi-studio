import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3100',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.CI
    ? undefined
    : [
        {
          command:
            'cd ../api && PORT=4100 DATABASE_URL="postgresql://app:local_dev_password@127.0.0.1:5438/kanjihanzi" CORS_ORIGINS="http://localhost:3100" SESSION_SECRET="e2e-session-secret-at-least-32-characters-long" LOG_LEVEL=error npx tsx src/main.ts',
          url: 'http://localhost:4100/health',
          reuseExistingServer: true,
          timeout: 60_000,
        },
        {
          command: 'NEXT_PUBLIC_API_URL=http://localhost:4100/api/v1 PORT=3100 npm run dev',
          url: 'http://localhost:3100',
          reuseExistingServer: true,
          timeout: 60_000,
        },
      ],
});
