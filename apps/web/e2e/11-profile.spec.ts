import { test, expect, registerUser, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD 28.4 Scenario 11: Profile page — user can view basic profile (E06-06).
 */
test.describe('PRD 28.4 Scenario 11: Profile page', () => {
  test('authenticated user sees profile page with their info', async ({ page }) => {
    const timestamp = Date.now();
    const email = `profile${timestamp}@example.com`;
    await registerUser(page, email, 'TestPass123!', 'Profile User');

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
    // ProtectedRoute redirects client-side after the session check resolves.
    await page.waitForURL(/\/login/, { timeout: 15_000 });

    expect(page.url()).toContain('/login');
    await expect(page.locator('#email, input[type="email"]').first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
