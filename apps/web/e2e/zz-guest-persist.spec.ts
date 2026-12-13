import {
  test,
  expect,
  navigateToCharacterPractice,
  drawStroke,
  waitForPageLoad,
} from './helpers/fixtures';

const SINGLE_STROKE_ID = 'adf34c05-219d-441a-a7e0-95283d86bafd';

test('guest practice progress persists locally across reload (PRD 30.11 gate 8)', async ({
  page,
}) => {
  await navigateToCharacterPractice(page, SINGLE_STROKE_ID);
  await drawStroke(page, 0.2, 0.5, 0.8, 0.5);
  await page.waitForTimeout(500);
  await page.click('button:has-text("Submit")');
  await waitForPageLoad(page);
  await expect(page.locator('p[aria-live="polite"]:has-text("saved on this device")')).toBeVisible({
    timeout: 10_000,
  });

  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  console.log('IndexedDB after guest save:', JSON.stringify(dbs));
  expect(dbs).toContain('kanjihanzi-guest-progress');

  const count = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res, rej) => {
      const r = indexedDB.open('kanjihanzi-guest-progress', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('progress-records', 'readonly');
    const all = await new Promise<any[]>((res) => {
      const g = tx.objectStore('progress-records').getAll();
      g.onsuccess = () => res(g.result);
      g.onerror = () => res([]);
    });
    return all.length;
  });
  console.log('Guest records before reload:', count);
  expect(count).toBeGreaterThan(0);

  await page.reload();
  await waitForPageLoad(page);
  const count2 = await page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name);
    if (!names.includes('kanjihanzi-guest-progress')) return -1;
    const db: IDBDatabase = await new Promise((res, rej) => {
      const r = indexedDB.open('kanjihanzi-guest-progress', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('progress-records', 'readonly');
    const all = await new Promise<any[]>((res) => {
      const g = tx.objectStore('progress-records').getAll();
      g.onsuccess = () => res(g.result);
      g.onerror = () => res([]);
    });
    return all.length;
  });
  console.log('Guest records after reload:', count2);
  expect(count2).toBeGreaterThan(0);
});
