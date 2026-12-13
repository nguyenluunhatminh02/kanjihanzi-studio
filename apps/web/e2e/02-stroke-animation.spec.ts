import { test, expect, navigateToCharacterPractice, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 2: Guest opens character and plays stroke animation', () => {
  test('guest views character detail and plays animation', async ({ page }) => {
    await page.goto('/characters');
    await waitForPageLoad(page);
    
    await page.click('[data-testid="character-card"]:first-child');
    await waitForPageLoad(page);
    
    await expect(page.locator('h2')).toBeVisible();
    await expect(page.locator('text=Watch Animation')).toBeVisible();
    
    await page.click('text=Watch Animation');
    await page.waitForURL('**/practice/**?mode=animation');
    await waitForPageLoad(page);
    
    await expect(page.locator('canvas[aria-label="Character writing canvas"]')).toBeVisible();
    await expect(page.locator('text=Animation')).toBeVisible();
  });
});
