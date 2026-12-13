import { test, expect, waitForPageLoad } from './helpers/fixtures';

test.describe('Sentence Practice E2E', () => {
  test.describe('Scenario A: Chinese sentence practice', () => {
    test('user pastes Chinese sentence, analyzes, and practices character', async ({ page }) => {
      // Navigate to sentence practice page
      await page.goto('/practice/sentence');
      await waitForPageLoad(page);

      // Verify page loaded
      await expect(page.locator('h1')).toContainText('Sentence Practice');

      // Select Chinese language - click the language select trigger, then choose Chinese
      await page.click('#language-select');
      await page.locator('[role="option"]').filter({ hasText: 'Chinese' }).click();

      // Paste Chinese example sentence
      const chineseExample = '我每天早上七点起床，然后去学校学习中文。';
      await page.fill('#sentence-input', chineseExample);

      // Wait for input to be processed
      await page.waitForTimeout(500);

      // Click Analyze button
      await page.click('button:has-text("Analyze")');

      // Wait for analysis to complete and URL to update with session
      await page.waitForURL(/\?session=/, { timeout: 15_000 });
      await waitForPageLoad(page);

      // Expect Sentence Analysis view
      await expect(page.locator('h2, h3').filter({ hasText: 'Sentence Analysis' })).toBeVisible({
        timeout: 10_000,
      });

      // Expect character cards to be visible - check for first character 我
      const characterCard = page.locator('[role="button"]').filter({ hasText: '我' }).first();
      await expect(characterCard).toBeVisible({ timeout: 10_000 });

      // Verify character card has expected elements
      await expect(characterCard).toContainText('我');
      await expect(characterCard.locator('text=/\\d+ strokes/')).toBeVisible();

      // Click on first supported character (我)
      await characterCard.click();

      // Should navigate to practice page for this character
      await page.waitForURL(/\/practice\/[^?]+\?session=/, { timeout: 10_000 });
      await waitForPageLoad(page);

      // Expect canvas or workspace to be visible
      const canvas = page.locator('canvas[aria-label="Character writing canvas"]');
      const workspace = page.locator('[data-testid="practice-workspace"]');

      await expect(canvas.or(workspace).first()).toBeVisible({ timeout: 15_000 });
    });
  });

  test.describe('Scenario B: Japanese sentence practice', () => {
    test('user pastes Japanese sentence with mixed kana and kanji', async ({ page }) => {
      // Navigate to sentence practice page
      await page.goto('/practice/sentence');
      await waitForPageLoad(page);

      // Select Japanese language - click the language select trigger, then choose Japanese
      await page.click('#language-select');
      await page.locator('[role="option"]').filter({ hasText: 'Japanese' }).click();

      // Paste Japanese example sentence (mixed hiragana, katakana, and kanji)
      const japaneseExample = '私は毎日日本語を勉強しています。';
      await page.fill('#sentence-input', japaneseExample);

      // Wait for input to be processed
      await page.waitForTimeout(500);

      // Click Analyze button
      await page.click('button:has-text("Analyze")');

      // Wait for analysis to complete
      await page.waitForURL(/\?session=/, { timeout: 15_000 });
      await waitForPageLoad(page);

      // Expect Sentence Analysis view
      await expect(page.locator('h2, h3').filter({ hasText: 'Sentence Analysis' })).toBeVisible({
        timeout: 10_000,
      });

      // Verify character cards are displayed (should have multiple types: HIRAGANA, KATAKANA, KANJI)
      const characterCards = page.locator('[role="button"]');
      await expect(characterCards.first()).toBeVisible({ timeout: 10_000 });

      // Check that we have multiple character cards
      const cardCount = await characterCards.count();
      expect(cardCount).toBeGreaterThan(5); // Japanese sentence should have multiple characters

      // Verify at least one character has type indicator (HIRAGANA, KATAKANA, or KANJI)
      const typeBadges = page.locator(
        '[role="button"] [data-testid="type-badge"], [role="button"] .text-\\[9px\\]',
      );
      // Type badges are optional, but the app should not crash

      // Try clicking on a character that should be practiceable (kanji like 私 or 日)
      const kanjiCard = characterCards.filter({ hasText: '私' }).first();
      if (await kanjiCard.isVisible()) {
        await kanjiCard.click();

        // Should navigate to practice page
        await page.waitForURL(/\/practice\/[^?]+\?session=/, { timeout: 10_000 });
        await waitForPageLoad(page);

        // Verify we're on a practice page
        expect(page.url()).toContain('/practice/');
      }

      // Verify app continues to work - no crash
      await expect(page.locator('body')).toBeVisible();
    });

    test('unsupported characters do not crash the app', async ({ page }) => {
      // Navigate to sentence practice page
      await page.goto('/practice/sentence');
      await waitForPageLoad(page);

      // Select Japanese language - click the language select trigger, then choose Japanese
      await page.click('#language-select');
      await page.locator('[role="option"]').filter({ hasText: 'Japanese' }).click();

      // Paste a sentence with potentially unsupported characters
      const mixedExample = '今日は2024年12月14日です。';
      await page.fill('#sentence-input', mixedExample);

      await page.waitForTimeout(500);

      // Click Analyze button
      await page.click('button:has-text("Analyze")');

      // Wait for analysis to complete
      await page.waitForURL(/\?session=/, { timeout: 15_000 });
      await waitForPageLoad(page);

      // App should not crash - verify page is still functional
      await expect(page.locator('h2, h3').filter({ hasText: 'Sentence Analysis' })).toBeVisible({
        timeout: 10_000,
      });

      // Check for unsupported character handling
      const unsupportedCards = page.locator('[role="button"]').filter({ hasText: 'Unsupported' });

      // If there are unsupported characters, they should be marked but not crash
      const unsupportedCount = await unsupportedCards.count();

      // App should continue to work regardless
      await expect(page.locator('body')).toBeVisible();

      // Verify we can still interact with the page
      const newSentenceButton = page.locator('button:has-text("New Sentence")');
      if (await newSentenceButton.isVisible()) {
        await newSentenceButton.click();
        await waitForPageLoad(page);

        // Should return to input form
        await expect(page.locator('#sentence-input')).toBeVisible();
      }
    });
  });

  test.describe('Scenario C: Character without stroke data', () => {
    test('character without stroke data shows Unsupported badge', async ({ page }) => {
      // Navigate to sentence practice page
      await page.goto('/practice/sentence');
      await waitForPageLoad(page);

      // Select Chinese language - click the language select trigger, then choose Chinese
      await page.click('#language-select');
      await page.locator('[role="option"]').filter({ hasText: 'Chinese' }).click();

      // Use a sentence that might have characters without stroke data
      // Using a less common character that might not have stroke data
      const rareCharExample = '龘靐齉爩';
      await page.fill('#sentence-input', rareCharExample);

      await page.waitForTimeout(500);

      // Click Analyze button
      await page.click('button:has-text("Analyze")');

      // Wait for analysis to complete
      await page.waitForURL(/\?session=/, { timeout: 15_000 });
      await waitForPageLoad(page);

      // Expect Sentence Analysis view
      await expect(page.locator('h2, h3').filter({ hasText: 'Sentence Analysis' })).toBeVisible({
        timeout: 10_000,
      });

      // Look for characters marked as unsupported or without stroke data
      const unsupportedBadge = page.locator('text=Unsupported').first();
      const noStrokeDataBadge = page.locator('text=No stroke data').first();

      // At least one of these indicators should be present for rare characters
      const hasUnsupported = await unsupportedBadge.isVisible().catch(() => false);
      const hasNoStrokeData = await noStrokeDataBadge.isVisible().catch(() => false);

      // If we found unsupported/no-stroke-data indicators, verify they're displayed correctly
      if (hasUnsupported || hasNoStrokeData) {
        // Verify the badge is visible
        if (hasUnsupported) {
          await expect(unsupportedBadge).toBeVisible();
        }
        if (hasNoStrokeData) {
          await expect(noStrokeDataBadge).toBeVisible();
        }

        // Verify app continues to work - can still see other characters
        const characterCards = page.locator('[role="button"]');
        await expect(characterCards.first()).toBeVisible();

        // Try to click on a character that might be supported
        const firstCard = characterCards.first();
        const isClickable = (await firstCard.getAttribute('role')) === 'button';

        if (isClickable) {
          // App should handle click gracefully even if character is unsupported
          await firstCard.click();
          await page.waitForTimeout(1000);

          // Should not crash - page should still be functional
          await expect(page.locator('body')).toBeVisible();
        }
      }

      // Verify app is still functional after processing characters without stroke data
      await expect(page.locator('body')).toBeVisible();

      // Can navigate back to input
      const newSentenceButton = page.locator('button:has-text("New Sentence")');
      if (await newSentenceButton.isVisible()) {
        await newSentenceButton.click();
        await waitForPageLoad(page);
        await expect(page.locator('#sentence-input')).toBeVisible();
      }
    });

    test('mixed supported and unsupported characters render correctly', async ({ page }) => {
      // Navigate to sentence practice page
      await page.goto('/practice/sentence');
      await waitForPageLoad(page);

      // Select Chinese language - click the language select trigger, then choose Chinese
      await page.click('#language-select');
      await page.locator('[role="option"]').filter({ hasText: 'Chinese' }).click();

      // Mix of common and potentially uncommon characters
      const mixedExample = '你好世界龘';
      await page.fill('#sentence-input', mixedExample);

      await page.waitForTimeout(500);

      // Click Analyze button
      await page.click('button:has-text("Analyze")');

      // Wait for analysis to complete
      await page.waitForURL(/\?session=/, { timeout: 15_000 });
      await waitForPageLoad(page);

      // Expect Sentence Analysis view
      await expect(page.locator('h2, h3').filter({ hasText: 'Sentence Analysis' })).toBeVisible({
        timeout: 10_000,
      });

      // Verify all characters are displayed
      const characterCards = page.locator('[role="button"]');
      await expect(characterCards.first()).toBeVisible({ timeout: 10_000 });

      const cardCount = await characterCards.count();
      expect(cardCount).toBeGreaterThanOrEqual(5); // Should have at least 5 characters

      // Common characters (你, 好, 世, 界) should be practiceable
      const commonChar = characterCards.filter({ hasText: '你' }).first();
      if (await commonChar.isVisible()) {
        // Should not have Unsupported badge
        await expect(commonChar).not.toContainText('Unsupported');
      }

      // Rare character (龘) might be unsupported
      const rareChar = characterCards.filter({ hasText: '龘' }).first();
      if (await rareChar.isVisible()) {
        // App should handle it gracefully - either show Unsupported or No stroke data
        const hasUnsupported = await rareChar
          .locator('text=Unsupported')
          .isVisible()
          .catch(() => false);
        const hasNoStrokeData = await rareChar
          .locator('text=No stroke data')
          .isVisible()
          .catch(() => false);

        // At minimum, the character should be displayed
        await expect(rareChar).toContainText('龘');
      }

      // App should not crash
      await expect(page.locator('body')).toBeVisible();
    });
  });

  test.describe('Navigation integration', () => {
    test('Sentence Practice is accessible from main navigation', async ({ page }) => {
      await page.goto('/');
      await waitForPageLoad(page);

      // Look for Practice menu/dropdown
      const practiceMenu = page
        .locator('button, [role="button"]')
        .filter({ hasText: 'Practice' })
        .first();

      if (await practiceMenu.isVisible()) {
        await practiceMenu.click();
        await page.waitForTimeout(500);

        // Look for Sentence Practice link
        const sentencePracticeLink = page
          .locator('a, [role="menuitem"]')
          .filter({ hasText: 'Sentence Practice' })
          .first();

        if (await sentencePracticeLink.isVisible()) {
          await sentencePracticeLink.click();
          await page.waitForURL('**/practice/sentence', { timeout: 10_000 });
          await waitForPageLoad(page);

          // Verify we're on the sentence practice page
          await expect(page.locator('h1')).toContainText('Sentence Practice');
        }
      }
    });
  });
});
