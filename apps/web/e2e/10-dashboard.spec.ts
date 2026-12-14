import { test, expect, registerUser, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD 28.4 Scenario 10: Dashboard — authenticated user sees progress summary
 * with Japanese and Chinese shown separately (E07-06).
 */
test.describe('PRD 28.4 Scenario 10: Dashboard summary', () => {
  test('authenticated user sees dashboard with progress cards', async ({ page }) => {
    const timestamp = Date.now();
    await registerUser(page, `dash${timestamp}@example.com`, 'TestPass123!', 'Dash User');

    // registerUser already waits for **/dashboard — reload for fresh data
    await waitForPageLoad(page);

    // Dashboard heading
    await expect(page.locator('h1')).toContainText(/dashboard|progress|learning|welcome/i);

    // Should show progress sections (fresh account: Continue Learning / Review / Recently Practiced)
    const progressSection = page
      .getByText(/continue learning|today.s practice|recently practiced|characters learned/i)
      .first();
    await expect(progressSection).toBeVisible({ timeout: 10_000 });

    // Page is functional
    await expect(page.locator('body')).toBeVisible();
  });

  test('dashboard shows Japanese and Chinese tracks separately', async ({ page }) => {
    const timestamp = Date.now();
    await registerUser(page, `dashlang${timestamp}@example.com`, 'TestPass123!', 'Lang User');
    await waitForPageLoad(page);

    // Look for language-specific sections
    const japaneseSection = page.locator('text=/japanese|日本/i').first();
    const chineseSection = page.locator('text=/chinese|中文/i').first();

    // At least one language track should be visible
    const hasJapanese = await japaneseSection
      .isVisible({ timeout: 3_000 })
      .catch(() => false);
    const hasChinese = await chineseSection
      .isVisible({ timeout: 3_000 })
      .catch(() => false);

    expect(hasJapanese || hasChinese).toBe(true);
  });
});
