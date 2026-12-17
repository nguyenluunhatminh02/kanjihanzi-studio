import {
  test,
  expect,
  navigateToCharacterPractice,
  drawStroke,
  waitForPageLoad,
} from './helpers/fixtures';

// Single-stroke 一: one wrong stroke → NEEDS_IMPROVEMENT (not INCOMPLETE).
const SINGLE_STROKE_ID = '9b482800-b2c2-48b2-87bc-1e8328b3a0e6';

test.describe('PRD 28.4 Scenario 5: Result feedback identifies incorrect stroke', () => {
  test('guest draws wrong stroke and sees error feedback', async ({ page }) => {
    await navigateToCharacterPractice(page, SINGLE_STROKE_ID);

    // FREEHAND: TRACE gates Submit until every stroke passes, but this test
    // intentionally submits a wrong stroke for NEEDS_IMPROVEMENT feedback.
    await page.getByRole('radio', { name: 'Freehand' }).click();

    // Wrong direction for horizontal stroke 一 (right-to-left).
    await drawStroke(page, 0.8, 0.5, 0.2, 0.5);
    await page.waitForTimeout(500);

    await page.click('button:has-text("Submit")');
    await waitForPageLoad(page);

    await expect(page.locator('text=Practice Result')).toBeVisible();
    // Result badge only (per-stroke cells also say "Needs Improvement").
    // Badge renders as a div (not span) since the quick-win UI refresh.
    await expect(
      page
        .locator('section header div')
        .filter({ hasText: /^Needs Improvement$/ })
        .first(),
    ).toBeVisible();

    await expect(page.locator('table').first()).toBeVisible();
    await expect(page.locator('text=Stroke Direction')).toBeVisible();
  });
});
