import { test, expect, navigateToCharacterPractice, waitForPageLoad } from './helpers/fixtures';

test.describe('PRD 28.4 Scenario 2: Guest opens character and plays stroke animation', () => {
  test('guest views character detail and plays animation', async ({ page }) => {
    await page.goto('/characters');
    await waitForPageLoad(page);

    await page.click('[data-testid="character-card"]:first-child');
    await waitForPageLoad(page);

    // Character detail: glyph hero + actions (bare h2 matches footer headings too).
    await expect(page.locator('[aria-label^="Character "]').first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Watch Animation' })).toBeVisible();

    await page.getByRole('link', { name: 'Watch Animation' }).click();
    await page.waitForURL('**/practice/**?mode=animation');
    await waitForPageLoad(page);

    // ANIMATION mode renames the canvas aria-label (read-only demo).
    await expect(
      page.locator(
        'canvas[aria-label="Stroke order animation"], canvas[aria-label="Character writing canvas"]',
      ),
    ).toBeVisible({ timeout: 15_000 });
    // Mode badge + radio button both say "Animation" — take the badge (first).
    await expect(page.getByText('Animation', { exact: true }).first()).toBeVisible();
  });
});
