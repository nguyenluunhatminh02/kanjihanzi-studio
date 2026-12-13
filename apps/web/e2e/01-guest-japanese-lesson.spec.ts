import { test, expect, navigateToJapaneseTrack, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 1: Guest selects Japanese and opens beginner lesson', () => {
  test('guest navigates to Japanese track and opens N5 lesson', async ({ page }) => {
    await page.goto('/');
    await waitForPageLoad(page);
    
    await page.click('text=Learn');
    await page.click('text=Japanese');
    await waitForPageLoad(page);
    
    await expect(page.locator('h1')).toContainText('Japanese Kanji');
    await expect(page.locator('text=N5 Beginner')).toBeVisible();
    
    await page.click('text=N5 Beginner');
    await waitForPageLoad(page);
    
    await expect(page.locator('h1')).toContainText('N5 Beginner');
    await expect(page.locator('text=Lesson 01')).toBeVisible();
    
    await page.click('text=Lesson 01');
    await waitForPageLoad(page);
    
    await expect(page.locator('h1')).toContainText('Lesson 01');
    await expect(page.locator('[data-testid="character-tile"]')).toHaveCount(5);
  });
});
