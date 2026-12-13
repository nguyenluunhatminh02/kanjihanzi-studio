import { test, expect, navigateToCharacterPractice, drawStroke, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 3: Guest completes trace practice', () => {
  test('guest draws strokes in trace mode and submits', async ({ page }) => {
    await navigateToCharacterPractice(page);
    
    await expect(page.locator('text=Trace')).toBeVisible();
    await expect(page.locator('button[aria-pressed="true"]:has-text("Trace")')).toBeVisible();
    
    await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
    await page.waitForTimeout(500);
    
    await expect(page.locator('text=Stroke: 1 /')).toBeVisible();
    
    await drawStroke(page, 0.5, 0.2, 0.5, 0.8);
    await page.waitForTimeout(500);
    
    await expect(page.locator('text=Stroke: 2 /')).toBeVisible();
    
    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);
    
    await expect(page.locator('text=Practice Result')).toBeVisible();
    await expect(page.locator('text=/\\d+ \\/ 100/')).toBeVisible();
  });
});
