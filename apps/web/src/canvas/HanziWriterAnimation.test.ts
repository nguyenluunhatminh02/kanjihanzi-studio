/**
 * Unit tests for HanziWriterAnimation char-data loading (F-04 / F-11).
 *
 * Covers:
 * - Cache key separation: same glyph under two script variants → two entries
 * - URL includes the scriptVariant segment
 * - Rejected fetches are evicted so the next call retries
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { CharacterJson } from 'hanzi-writer';
import {
  charDataCacheKey,
  hanziDataUrl,
  loadCharData,
  clearCharDataCache,
  getCharDataCacheSize,
} from './HanziWriterAnimation';

const fakeData = (marker: string): CharacterJson =>
  ({ strokes: [], medians: [], marking: marker }) as unknown as CharacterJson;

describe('HanziWriterAnimation char data loader', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    clearCharDataCache();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearCharDataCache();
  });

  it('builds a variant-scoped URL', () => {
    expect(hanziDataUrl('CHINESE_SIMPLIFIED', '一')).toBe('/hanzi-data/CHINESE_SIMPLIFIED/%E4%B8%80.json');
    expect(hanziDataUrl('JAPANESE_KANJI', '一')).toBe('/hanzi-data/JAPANESE_KANJI/%E4%B8%80.json');
  });

  it('uses distinct cache keys for the same glyph under two variants (F-04)', () => {
    expect(charDataCacheKey('CHINESE_SIMPLIFIED', '一')).not.toBe(
      charDataCacheKey('JAPANESE_KANJI', '一'),
    );
    expect(charDataCacheKey('CHINESE_SIMPLIFIED', '一')).toBe('CHINESE_SIMPLIFIED:一');
  });

  it('fetches and caches two variants of the same glyph separately (F-04)', async () => {
    const zh = fakeData('zh');
    const ja = fakeData('ja');
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => zh,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ja,
      });

    const [a, b] = await Promise.all([
      loadCharData('CHINESE_SIMPLIFIED', '一'),
      loadCharData('JAPANESE_KANJI', '一'),
    ]);

    expect(a).toBe(zh);
    expect(b).toBe(ja);
    expect(getCharDataCacheSize()).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('/hanzi-data/CHINESE_SIMPLIFIED/');
    expect(fetchMock.mock.calls[1][0]).toContain('/hanzi-data/JAPANESE_KANJI/');
  });

  it('serves subsequent loads from cache without refetching', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => fakeData('zh'),
    });

    await loadCharData('CHINESE_SIMPLIFIED', '一');
    await loadCharData('CHINESE_SIMPLIFIED', '一');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getCharDataCacheSize()).toBe(1);
  });

  it('evicts a rejected fetch so the next call can retry (F-04/F-11)', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('network down'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => fakeData('retry'),
      });

    await expect(loadCharData('CHINESE_SIMPLIFIED', '一')).rejects.toThrow('network down');
    // Rejected promise must not remain in the cache.
    expect(getCharDataCacheSize()).toBe(0);

    const data = await loadCharData('CHINESE_SIMPLIFIED', '一');
    expect((data as { marking?: string }).marking).toBe('retry');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('evicts a non-OK HTTP response so the next call can retry', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => fakeData('after-404'),
      });

    await expect(loadCharData('CHINESE_SIMPLIFIED', '一')).rejects.toThrow(/404/);
    expect(getCharDataCacheSize()).toBe(0);

    const data = await loadCharData('CHINESE_SIMPLIFIED', '一');
    expect((data as { marking?: string }).marking).toBe('after-404');
  });

  it('does not evict a sibling variant entry when one variant fails', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => fakeData('ja-ok'),
      })
      .mockRejectedValueOnce(new TypeError('zh down'));

    await loadCharData('JAPANESE_KANJI', '一');
    await expect(loadCharData('CHINESE_SIMPLIFIED', '一')).rejects.toThrow('zh down');

    // JA entry must survive the ZH failure.
    expect(getCharDataCacheSize()).toBe(1);
    const again = await loadCharData('JAPANESE_KANJI', '一');
    expect((again as { marking?: string }).marking).toBe('ja-ok');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
