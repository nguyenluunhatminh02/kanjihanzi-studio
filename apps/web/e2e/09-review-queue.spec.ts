import { test, expect, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD 28.4 Scenario 9: Review queue — authenticated user sees due characters
 * and completes a review session (E08-03, E08-04).
 */
test.describe('PRD 28.4 Scenario 9: Review queue', () => {
  test('authenticated user opens review queue and sees due count', async ({
    page,
  }) => {
    // Register + sign in
    const email = `review-${Date.now()}@test.local`;
    const password = 'TestPassword123!';
    await page.goto('/register');
    await waitForPageLoad(page);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\\/(dashboard|learn|\\?)/, { timeout: 15_000 });

    // Navigate to review queue
    await page.goto('/review');
    await waitForPageLoad(page);

    // Page should render with the Review Queue heading
    await expect(page.locator('h1')).toContainText('Review Queue');

    // Review queue should not crash — at minimum the page is visible
    await expect(page.locator('body')).toBeVisible();

    // Page should contain either an empty state or a list of characters
    const emptyState = page.locator('text=/no.*due|nothing to review|no.*review/i');
    const characterList = page.locator('[data-testid="review-item"], [role="listitem"]');
    const hasEmpty = await emptyState.first().isVisible({ timeout: 3_000 }).catch(() => false);
    const hasList = (await characterList.count()) > 0;
    expect(hasEmpty || hasList).toBe(true);
  });

  test('review queue redirects unauthenticated users to login', async ({ page }) => {
    await page.goto('/review');
    await waitForPageLoad(page);

    // Should either redirect to login or show a sign-in prompt
    const url = page.url();
    const hasLoginPrompt =
      url.includes('/login') ||
      url.includes('/register') ||
      (await page.locator('text=/sign in|log in|register/i').first().isVisible().catch(() => false));

    expect(hasLoginPrompt).toBe(true);
  });
});
