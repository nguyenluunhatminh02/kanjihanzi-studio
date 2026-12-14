import { test, expect, waitForPageLoad } from './helpers/fixtures';

/**
 * PRD E10-08: Accessibility review — major accessibility issues addressed.
 * Smoke test: verify critical a11y attributes on core pages.
 *
 * Full axe-core integration would require adding @axe-core/playwright as a dep;
 * this smoke test covers the most common violations manually.
 */
test.describe('PRD E10-08: Accessibility smoke test', () => {
  const corePages = [
    { name: 'Home', path: '/' },
    { name: 'Characters', path: '/characters' },
    { name: 'Sentence Practice', path: '/practice/sentence' },
    { name: 'Writing Practice', path: '/practice' },
  ];

  for (const { name, path } of corePages) {
    test(`${name} page has lang attribute and skip link`, async ({ page }) => {
      await page.goto(path);
      await waitForPageLoad(page);

      // <html lang="..."> must be present
      const htmlLang = await page.locator('html').getAttribute('lang');
      expect(htmlLang).toBeTruthy();
      expect(htmlLang).toMatch(/^(en|ja|zh|vi)/);

      // Skip-to-content link for keyboard users (may be visually hidden until focused)
      const skipLink = page.locator('a[href="#main-content"], a[href="#main"]').first();
      await expect(skipLink).toBeAttached({ timeout: 5_000 });

      // Main landmark
      const main = page.locator('main, [role="main"]').first();
      await expect(main).toBeVisible({ timeout: 5_000 });
    });
  }

  test('sentence practice form has labeled inputs', async ({ page }) => {
    await page.goto('/practice/sentence');
    await waitForPageLoad(page);

    // Language select must have a label
    const langSelect = page.locator('#language-select');
    await expect(langSelect).toBeVisible();
    const langLabel = page.locator('label[for="language-select"]');
    await expect(langLabel).toBeVisible();

    // Sentence input must have a label
    const sentenceInput = page.locator('#sentence-input');
    await expect(sentenceInput).toBeVisible();
    const sentenceLabel = page.locator('label[for="sentence-input"]');
    await expect(sentenceLabel).toBeVisible();

    // Buttons must have accessible names
    const analyzeBtn = page.locator('button:has-text("Analyze")');
    await expect(analyzeBtn).toBeVisible();
    const btnText = await analyzeBtn.textContent();
    expect(btnText?.trim()).toBeTruthy();
  });

  test('images have alt text or are decorative', async ({ page }) => {
    await page.goto('/');
    await waitForPageLoad(page);

    // All <img> elements must have alt attribute
    const images = page.locator('img');
    const count = await images.count();
    for (let i = 0; i < count; i++) {
      const alt = await images.nth(i).getAttribute('alt');
      // alt can be empty string (decorative) but must exist
      expect(alt).not.toBeNull();
    }
  });

  test('color contrast: body text is readable', async ({ page }) => {
    await page.goto('/');
    await waitForPageLoad(page);

    // Body background and text color should have sufficient contrast
    const bodyBg = await page.evaluate(() => {
      const body = document.body;
      const style = getComputedStyle(body);
      return { bg: style.backgroundColor, color: style.color };
    });

    // Basic sanity: background should not be the same as text color
    expect(bodyBg.bg).not.toBe(bodyBg.color);
  });
});
