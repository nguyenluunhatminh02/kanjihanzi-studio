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
  await page.waitForLoadState('networkidle');
}

export async function navigateToJapaneseTrack(page: Page) {
  await page.goto('/learn/japanese');
  await waitForPageLoad(page);
}

export async function navigateToFirstLesson(page: Page) {
  await navigateToJapaneseTrack(page);
  await page.click('text=N5 Beginner');
  await waitForPageLoad(page);
  await page.click('text=Lesson 01');
  await waitForPageLoad(page);
}

export async function navigateToCharacterPractice(page: Page, characterId?: string) {
  if (characterId) {
    await page.goto(`/practice/${characterId}`);
  } else {
    await navigateToFirstLesson(page);
    await page.click('[data-testid="character-tile"]:first-child');
  }
  await waitForPageLoad(page);
}

export async function drawStroke(
  page: Page,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
) {
  const canvas = page.locator('canvas[aria-label="Character writing canvas"]');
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
  await page.goto('/register');
  await waitForPageLoad(page);
  await page.fill('#displayName', displayName);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard');
}

export async function loginUser(page: Page, email: string, password: string) {
  await page.goto('/login');
  await waitForPageLoad(page);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard');
}
