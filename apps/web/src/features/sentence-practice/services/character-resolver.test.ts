/**
 * Unit tests for CharacterResolver caching rules (F-11).
 *
 * - Success → cached
 * - Definitive 404 → cached as null
 * - Network / 5xx errors → NOT cached (retry on next call)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApiClientError } from '@/lib/api/client';
import {
  fetchCharacterDetail,
  clearCharacterCache,
  getCharacterCacheSize,
} from './character-resolver';

vi.mock('@/lib/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/client')>();
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      get: vi.fn(),
    },
  };
});

import { apiClient } from '@/lib/api/client';

const getMock = vi.mocked(apiClient.get);

const detailFixture = {
  id: 'char-1',
  glyph: '一',
  readings: [],
  meanings: [],
  strokeCount: 1,
};

describe('character-resolver cache (F-11)', () => {
  beforeEach(() => {
    clearCharacterCache();
    getMock.mockReset();
  });

  afterEach(() => {
    clearCharacterCache();
  });

  it('caches a successful fetch', async () => {
    getMock.mockResolvedValueOnce({ data: detailFixture });

    const first = await fetchCharacterDetail('char-1');
    expect(first).toEqual(detailFixture);
    expect(getCharacterCacheSize()).toBe(1);

    const second = await fetchCharacterDetail('char-1');
    expect(second).toEqual(detailFixture);
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('caches a definitive 404 as null (stable missing)', async () => {
    getMock.mockRejectedValueOnce(new ApiClientError(404, 'Not Found', 'Character not found'));

    const first = await fetchCharacterDetail('missing-1');
    expect(first).toBeNull();
    expect(getCharacterCacheSize()).toBe(1);

    // Second call must hit the cache, not the network.
    const second = await fetchCharacterDetail('missing-1');
    expect(second).toBeNull();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('does NOT cache a network error — next call retries (F-11)', async () => {
    getMock
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce({ data: detailFixture });

    const first = await fetchCharacterDetail('char-net');
    expect(first).toBeNull();
    // Network failure must not poison the cache.
    expect(getCharacterCacheSize()).toBe(0);

    const second = await fetchCharacterDetail('char-net');
    expect(second).toEqual(detailFixture);
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getCharacterCacheSize()).toBe(1);
  });

  it('does NOT cache a 5xx server error — next call retries', async () => {
    getMock
      .mockRejectedValueOnce(new ApiClientError(503, 'Service Unavailable', 'upstream down'))
      .mockResolvedValueOnce({ data: detailFixture });

    const first = await fetchCharacterDetail('char-5xx');
    expect(first).toBeNull();
    expect(getCharacterCacheSize()).toBe(0);

    const second = await fetchCharacterDetail('char-5xx');
    expect(second).toEqual(detailFixture);
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it('does not let a failed fetch for one id affect another id', async () => {
    getMock
      .mockRejectedValueOnce(new TypeError('network down'))
      .mockResolvedValueOnce({ data: detailFixture });

    await fetchCharacterDetail('id-a');
    const ok = await fetchCharacterDetail('id-b');

    expect(ok).toEqual(detailFixture);
    expect(getCharacterCacheSize()).toBe(1);
  });
});
