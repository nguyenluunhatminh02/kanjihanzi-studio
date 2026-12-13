import { test, expect, registerUser, loginUser, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 7: User signs in on fresh browser and sees progress', () => {
  test('user registers, then signs in on new context and sees dashboard', async ({ browser }) => {
    const timestamp = Date.now();
    const email = `fresh${timestamp}@example.com`;
    const password = 'TestPass123!';
    
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();
    await registerUser(page1, email, password, 'Fresh User');
    await context1.close();
    
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await loginUser(page2, email, password);
    
    await waitForPageLoad(page2);
    await expect(page2.locator('h1')).toContainText('Welcome back');
    await expect(page2.locator('text=Japanese Progress')).toBeVisible();
    await expect(page2.locator('text=Chinese Progress')).toBeVisible();
    
    await context2.close();
  });
});
