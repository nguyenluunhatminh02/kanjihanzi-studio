import {
  test,
  expect,
  registerUser,
  drawStroke,
  navigateToCharacterPractice,
  waitForPageLoad,
} from './helpers/fixtures';

// Single-stroke 一: one stroke → non-INCOMPLETE attempt so guest save runs.
const SINGLE_STROKE_ID = '9b482800-b2c2-48b2-87bc-1e8328b3a0e6';

test.describe('PRD 28.4 Scenario 6: Guest registers and synchronizes progress', () => {
  test('guest practices, registers, and sees sync confirmation', async ({ page }) => {
    await navigateToCharacterPractice(page, SINGLE_STROKE_ID);

    await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
    await page.waitForTimeout(500);

    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);

    // Guest save note appears in result view with aria-live="polite".
    await expect(
      page.locator('p[aria-live="polite"]:has-text("saved on this device")'),
    ).toBeVisible({ timeout: 10_000 });

    const timestamp = Date.now();
    await registerUser(page, `test${timestamp}@example.com`, 'TestPass123!', 'Test User');

    await waitForPageLoad(page);
    await expect(page.locator('text=Welcome back, Test User')).toBeVisible();
  });
});
