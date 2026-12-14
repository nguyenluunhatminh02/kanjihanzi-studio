import { test, expect, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD 28.4 Scenario 11: Profile page — user can view basic profile (E06-06).
 */
test.describe('PRD 28.4 Scenario 11: Profile page', () => {
  test('authenticated user sees profile page with their info', async ({
    page,
  }) => {
    const email = `profile-${Date.now()}@test.local`;
    const password = 'TestPassword123!';
    await page.goto('/register');
    await waitForPageLoad(page);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\\/(dashboard|learn|\\?)/, { timeout: 15_000 });

    await page.goto('/profile');
    await waitForPageLoad(page);

    // Profile heading
    await expect(page.locator('h1')).toContainText(/profile|settings/i);

    // User email should be visible somewhere on the page
    await expect(page.locator(`text=${email}`).first()).toBeVisible({ timeout: 5_000 });

    // Profile form should be present
    const profileForm = page.locator('form, [data-testid="profile-form"]');
    await expect(profileForm.first()).toBeVisible({ timeout: 5_000 });
  });

  test('profile page redirects unauthenticated users', async ({ page }) => {
    await page.goto('/profile');
    await waitForPageLoad(page);

    const url = page.url();
    const hasLoginPrompt =
      url.includes('/login') ||
      url.includes('/register') ||
      (await page.locator('text=/sign in|log in|register/i').first().isVisible().catch(() => false));

    expect(hasLoginPrompt).toBe(true);
  });
});
