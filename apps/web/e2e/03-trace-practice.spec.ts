import {
  test,
  expect,
  navigateToCharacterPractice,
  drawStroke,
  waitForPageLoad,
} from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 3: Guest completes trace practice', () => {
  test('guest draws strokes in trace mode and submits', async ({ page }) => {
    // 十 (2 strokes: horizontal + vertical). Trace mode advances the
    // counter only when each stroke PASSES, so a 1-stroke char like 一
    // never reaches "Stroke: 2 /".
    await navigateToCharacterPractice(page, '6680a258-5f1e-47a4-88f4-ec2ac6d7dab3');

    // Mode badge + radio button both contain "Trace"; target the radio specifically.
    await expect(page.getByRole('radio', { name: 'Trace' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Trace', checked: true })).toBeVisible();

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
