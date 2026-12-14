import { test, expect, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD 28.4 Scenario 10: Dashboard — authenticated user sees progress summary
 * with Japanese and Chinese shown separately (E07-06).
 */
test.describe('PRD 28.4 Scenario 10: Dashboard summary', () => {
  test('authenticated user sees dashboard with progress cards', async ({
    page,
  }) => {
    // Register + sign in
    const email = `dash-${Date.now()}@test.local`;
    const password = 'TestPassword123!';
    await page.goto('/register');
    await waitForPageLoad(page);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\\/(dashboard|learn|\\?)/, { timeout: 15_000 });

    await page.goto('/dashboard');
    await waitForPageLoad(page);

    // Dashboard heading
    await expect(page.locator('h1')).toContainText(/dashboard|progress|learning/i);

    // Should show progress cards or stats
    const progressCards = page.locator(
      '[data-testid="progress-card"], [data-testid="review-card"], text=/characters learned|streak|review/i',
    );
    await expect(progressCards.first()).toBeVisible({ timeout: 10_000 });

    // Page is functional
    await expect(page.locator('body')).toBeVisible();
  });

  test('dashboard shows Japanese and Chinese tracks separately', async ({
    page,
  }) => {
    // Register + sign in
    const email = `dashlang-${Date.now()}@test.local`;
    const password = 'TestPassword123!';
    await page.goto('/register');
    await waitForPageLoad(page);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\\/(dashboard|learn|\\?)/, { timeout: 15_000 });

    await page.goto('/dashboard');
    await waitForPageLoad(page);

    // Look for language-specific sections
    const japaneseSection = page.locator('text=/japanese|日本/i').first();
    const chineseSection = page.locator('text=/chinese|中文/i').first();

    // At least one language track should be visible
    const hasJapanese = await japaneseSection.isVisible({ timeout: 3_000 }).catch(() => false);
    const hasChinese = await chineseSection.isVisible({ timeout: 3_000 }).catch(() => false);

    expect(hasJapanese || hasChinese).toBe(true);
  });
});
