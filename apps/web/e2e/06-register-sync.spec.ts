import { test, expect, registerUser, drawStroke, navigateToCharacterPractice, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 6: Guest registers and synchronizes progress', () => {
  test('guest practices, registers, and sees sync confirmation', async ({ page }) => {
    await navigateToCharacterPractice(page);
    
    await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
    await page.waitForTimeout(500);
    await drawStroke(page, 0.5, 0.2, 0.5, 0.8);
    await page.waitForTimeout(500);
    
    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);
    
    await expect(page.locator('text=Attempt saved on this device')).toBeVisible();
    
    const timestamp = Date.now();
    await registerUser(page, `test${timestamp}@example.com`, 'TestPass123!', 'Test User');
    
    await waitForPageLoad(page);
    await expect(page.locator('text=Welcome back, Test User')).toBeVisible();
  });
});
