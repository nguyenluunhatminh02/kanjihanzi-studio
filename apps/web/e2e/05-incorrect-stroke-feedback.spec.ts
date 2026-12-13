import { test, expect, navigateToCharacterPractice, drawStroke, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 5: Result feedback identifies incorrect stroke', () => {
  test('guest draws wrong stroke and sees error feedback', async ({ page }) => {
    await navigateToCharacterPractice(page);
    
    await drawStroke(page, 0.8, 0.5, 0.2, 0.5);
    await page.waitForTimeout(500);
    
    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);
    
    await expect(page.locator('text=Practice Result')).toBeVisible();
    await expect(page.locator('text=Needs Improvement')).toBeVisible();
    
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('text=Stroke Direction')).toBeVisible();
  });
});
