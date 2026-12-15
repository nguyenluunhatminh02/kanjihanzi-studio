import { test, expect, drawStroke, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 8: User opens Chinese and practices Simplified Hanzi', () => {
  test('user navigates to Chinese track and practices character', async ({ page }) => {
    await page.goto('/learn/chinese');
    await waitForPageLoad(page);

    await expect(page.locator('h1')).toContainText('Chinese Hanzi');
    await expect(page.locator('h3', { hasText: 'Beginner' })).toBeVisible();

    await page.locator('h3', { hasText: 'Beginner' }).click();
    await waitForPageLoad(page);

    await page.click('text=Lesson 01');
    await waitForPageLoad(page);

    await page.click('[data-testid="character-tile"]:first-child');
    await waitForPageLoad(page);

    // Detail page loads character client-side before action links appear.
    const practiceLink = page.getByRole('link', { name: 'Practice Writing' });
    await expect(practiceLink).toBeVisible({ timeout: 15_000 });
    await practiceLink.click();
    await page.waitForURL('**/practice/**');
    await waitForPageLoad(page);

    await expect(page.locator('canvas[aria-label="Character writing canvas"]')).toBeVisible({
      timeout: 15_000,
    });

    // FREEHAND: TRACE gates Submit until every stroke passes; this test
    // draws a single quick stroke and expects Submit to be enabled.
    await page.getByRole('radio', { name: 'Freehand' }).click();

    await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
    await page.waitForTimeout(500);

    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);

    await expect(page.locator('text=Practice Result')).toBeVisible();
  });
});
