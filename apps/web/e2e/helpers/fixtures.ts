import { test as base, expect, type Page } from '@playwright/test';

export { expect };

export const test = base.extend<{
  guestPage: Page;
  authenticatedPage: Page;
}>({
  guestPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
  authenticatedPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export async function waitForPageLoad(page: Page) {
  // Prefer load over networkidle: the app keeps background queries/polling
  // alive, so networkidle often never settles within the test timeout.
  await page.waitForLoadState('load');
  await page.waitForLoadState('domcontentloaded');
}

export async function navigateToJapaneseTrack(page: Page) {
  await page.goto('/learn/japanese');
  await waitForPageLoad(page);
}

export async function navigateToFirstLesson(page: Page) {
  await navigateToJapaneseTrack(page);
  await page.locator('h3', { hasText: 'N5 Beginner' }).click();
  await waitForPageLoad(page);
  await page.locator('text=Lesson 01').first().click();
  await waitForPageLoad(page);
}

export async function navigateToCharacterPractice(page: Page, characterId?: string) {
  if (characterId) {
    await page.goto(`/practice/${characterId}`);
  } else {
    // Lesson tiles open character detail (/characters/:id); start writing from there.
    await navigateToFirstLesson(page);
    const tile = page.locator('[data-testid="character-tile"]').first();
    const href = await tile.getAttribute('href');
    const id = href?.split('/').filter(Boolean).pop();
    if (!id) throw new Error('character-tile missing href');
    await page.goto(`/practice/${id}`);
  }
  await waitForPageLoad(page);
  // Canvas mounts after stroke-data loads (client fetch).
  await expect(page.locator('canvas[aria-label="Character writing canvas"]')).toBeVisible({
    timeout: 15_000,
  });
}

export async function drawStroke(
  page: Page,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
) {
  const canvas = page.locator('canvas[aria-label="Character writing canvas"]');
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Canvas not found');

  await canvas.hover({ position: { x: startX * box.width, y: startY * box.height } });
  await page.mouse.down();
  await page.mouse.move(box.x + endX * box.width, box.y + endY * box.height, { steps: 10 });
  await page.mouse.up();
}

export async function registerUser(
  page: Page,
  email: string,
  password: string,
  displayName: string,
) {
  const submit = async () => {
    await page.goto('/register');
    await waitForPageLoad(page);
    await page.fill('#displayName', displayName);
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.click('button[type="submit"]');
  };

  await submit();

  // After register, pending guest progress may show a merge confirmation
  // dialog (PRD 23.2) before redirecting to the dashboard.
  const mergeDialog = page.locator('[role="dialog"]', {
    hasText: 'Merge Guest Progress',
  });
  try {
    await mergeDialog.waitFor({ state: 'visible', timeout: 5_000 });
    await page.click('button:has-text("Merge Progress")');
  } catch {
    // No merge dialog — straight redirect to dashboard.
  }

  try {
    await page.waitForURL('**/dashboard', { timeout: 10_000 });
  } catch {
    // Likely rate-limited (429) or a transient form error — retry once.
    await submit();
    try {
      await mergeDialog.waitFor({ state: 'visible', timeout: 5_000 });
      await page.click('button:has-text("Merge Progress")');
    } catch {
      // No merge dialog on retry.
    }
    await page.waitForURL('**/dashboard', { timeout: 15_000 });
  }
}

export async function loginUser(page: Page, email: string, password: string) {
  await page.goto('/login');
  await waitForPageLoad(page);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard');
}
