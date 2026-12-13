import { test, expect, navigateToJapaneseTrack, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 1: Guest selects Japanese and opens beginner lesson', () => {
  test('guest navigates to Japanese track and opens N5 lesson', async ({ page }) => {
    await page.goto('/');
    await waitForPageLoad(page);

    // DesktopNav: accessible name is "Learn (menu closed)" via sr-only suffix.
    await page.getByRole('button', { name: /^Learn\b/ }).click();
    await page.getByRole('menuitem', { name: 'Japanese', exact: true }).click();
    await waitForPageLoad(page);

    await expect(page.locator('h1')).toContainText('Japanese Kanji');
    await expect(page.locator('h3', { hasText: 'N5 Beginner' })).toBeVisible();

    await page.locator('h3', { hasText: 'N5 Beginner' }).click();
    await waitForPageLoad(page);

    await expect(page.locator('h1')).toContainText('N5 Beginner');
    await expect(page.locator('text=Lesson 01').first()).toBeVisible();

    await page.locator('text=Lesson 01').first().click();
    await waitForPageLoad(page);

    await expect(page.locator('h1')).toContainText('Lesson 01');
    await expect(page.locator('[data-testid="character-tile"]')).toHaveCount(5);
  });
});
