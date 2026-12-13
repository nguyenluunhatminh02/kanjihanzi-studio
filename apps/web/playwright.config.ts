import { defineConfig, devices } from '@playwright/test';

/**
 * E2E config targets the running stack (API :4000, Web :3000 by default).
 * webServer entries only start processes when those ports are not already up.
 * Override the web port with BASE_URL or WEB_PORT when :3000 is occupied.
 */
const apiHealth = process.env.API_HEALTH_URL || 'http://localhost:4000/health';
const webUrl = process.env.BASE_URL || 'http://localhost:3000';
const webPort = process.env.WEB_PORT || new URL(webUrl).port || '3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL: webUrl,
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
            'cd ../api && PORT=4000 DATABASE_URL="postgresql://app:local_dev_password@127.0.0.1:5438/kanjihanzi" CORS_ORIGINS="http://localhost:3000,http://localhost:3100" SESSION_SECRET="e2e-session-secret-at-least-32-characters-long" LOG_LEVEL=error STROKE_ASSETS_DIR="/home/kronosss2002/Desktop/luyenvietchuhan/apps/api/public/strokes" node dist/main.js',
          url: apiHealth,
          reuseExistingServer: true,
          timeout: 60_000,
        },
        {
          command: `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 PORT=${webPort} npm run start -- -p ${webPort}`,
          url: webUrl,
          reuseExistingServer: true,
          timeout: 60_000,
        },
      ],
});
