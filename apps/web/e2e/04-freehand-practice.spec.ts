import { test, expect, navigateToCharacterPractice, drawStroke, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 4: Guest completes freehand practice', () => {
  test('guest switches to freehand mode and practices', async ({ page }) => {
    await navigateToCharacterPractice(page);
    
    await page.click('button:has-text("Freehand")');
    await expect(page.locator('button[aria-pressed="true"]:has-text("Freehand")')).toBeVisible();
    
    await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
    await page.waitForTimeout(500);
    
    await expect(page.locator('text=Stroke: 1 /')).toBeVisible();
    
    await drawStroke(page, 0.5, 0.2, 0.5, 0.8);
    await page.waitForTimeout(500);
    
    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);
    
    await expect(page.locator('text=Practice Result')).toBeVisible();
  });
});
