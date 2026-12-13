/**
 * Unit tests for StrokeDataProvider service.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { LanguageCode, ScriptVariant } from '@kanjihanzi/shared';
import {
  supports,
  getStrokeData,
  clearStrokeDataCache,
  getStrokeDataCacheSize,
} from './stroke-data-provider';

// Mock the apiClient
vi.mock('@/lib/api/client', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('StrokeDataProvider', () => {
  beforeEach(() => {
    clearStrokeDataCache();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('supports', () => {
    it('returns true for valid character with language and script', () => {
      expect(supports('日', 'ja', 'JAPANESE_KANJI')).toBe(true);
    });

    it('returns true for Chinese character', () => {
      expect(supports('中', 'zh', 'CHINESE_SIMPLIFIED')).toBe(true);
    });

    it('returns false for empty character', () => {
      expect(supports('', 'ja', 'JAPANESE_KANJI')).toBe(false);
    });

    it('returns false for missing language', () => {
      expect(supports('日', '' as unknown as LanguageCode, 'JAPANESE_KANJI')).toBe(false);
    });

    it('returns false for missing scriptVariant', () => {
      expect(supports('日', 'ja', '' as unknown as ScriptVariant)).toBe(false);
    });
  });

  describe('getStrokeData', () => {
    it('returns null when characterId is empty', async () => {
      const result = await getStrokeData('');
      expect(result).toBeNull();
    });

    it('fetches and returns stroke data successfully', async () => {
      const mockMetadata = {
        data: {
          characterId: 'test-char-id',
          scriptVariant: 'JAPANESE_KANJI',
          writingStandard: 'JOYO',
          datasetVersion: '1.0.0',
          strokeCount: 4,
          directionVerified: true,
          qualityStatus: 'VERIFIED',
          coordinateSystem: { width: 1024, height: 1024 },
          assetUrl: 'https://example.com/strokes/test.json',
          checksum: 'sha256:abc123',
          sourceName: 'KanjiVG',
        },
      };

      const mockAsset = {
        strokes: [
          {
            index: 0,
            centerline: [
              { x: 0.1, y: 0.2 },
              { x: 0.3, y: 0.4 },
            ],
            startAnchor: { x: 0.1, y: 0.2 },
            endAnchor: { x: 0.3, y: 0.4 },
            directionVerified: true,
            qualityStatus: 'VERIFIED',
          },
        ],
        strokeCount: 1,
        coordinateSystem: { width: 1024, height: 1024 },
      };

      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockResolvedValueOnce(mockMetadata);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAsset),
      });

      const result = await getStrokeData('test-char-id');

      expect(result).not.toBeNull();
      expect(result?.characterId).toBe('test-char-id');
      expect(result?.strokeCount).toBe(1);
      expect(result?.strokes).toHaveLength(1);
      expect(result?.sourceName).toBe('KanjiVG');
      expect(apiClient.get).toHaveBeenCalledWith('/characters/test-char-id/stroke-data');
      expect(mockFetch).toHaveBeenCalledWith('https://example.com/strokes/test.json');
    });

    it('returns cached data on second call', async () => {
      const mockMetadata = {
        data: {
          characterId: 'cached-char',
          scriptVariant: 'JAPANESE_KANJI',
          writingStandard: 'JOYO',
          datasetVersion: '1.0.0',
          strokeCount: 2,
          directionVerified: true,
          qualityStatus: 'VERIFIED',
          coordinateSystem: { width: 1024, height: 1024 },
          assetUrl: 'https://example.com/strokes/cached.json',
          checksum: 'sha256:def456',
        },
      };

      const mockAsset = {
        strokes: [],
        strokeCount: 0,
      };

      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockResolvedValueOnce(mockMetadata);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAsset),
      });

      // First call
      await getStrokeData('cached-char');
      expect(apiClient.get).toHaveBeenCalledTimes(1);

      // Second call should use cache
      const cachedResult = await getStrokeData('cached-char');
      expect(apiClient.get).toHaveBeenCalledTimes(1); // No additional call
      expect(cachedResult).not.toBeNull();
    });

    it('returns null when API call fails', async () => {
      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('API error'));

      const result = await getStrokeData('error-char');
      expect(result).toBeNull();
    });

    it('returns null when asset fetch fails', async () => {
      const mockMetadata = {
        data: {
          characterId: 'fail-asset',
          scriptVariant: 'JAPANESE_KANJI',
          writingStandard: 'JOYO',
          datasetVersion: '1.0.0',
          strokeCount: 1,
          directionVerified: true,
          qualityStatus: 'VERIFIED',
          coordinateSystem: { width: 1024, height: 1024 },
          assetUrl: 'https://example.com/strokes/fail.json',
          checksum: 'sha256:xyz789',
        },
      };

      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockResolvedValueOnce(mockMetadata);
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      const result = await getStrokeData('fail-asset');
      expect(result).toBeNull();
    });

    it('caches null result to avoid repeated failed fetches', async () => {
      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Not found'));

      // First call fails
      await getStrokeData('not-found');
      expect(apiClient.get).toHaveBeenCalledTimes(1);

      // Second call should use cached null
      const result = await getStrokeData('not-found');
      expect(result).toBeNull();
      expect(apiClient.get).toHaveBeenCalledTimes(1); // No additional call
    });
  });

  describe('cache management', () => {
    it('clearStrokeDataCache clears all cached data', async () => {
      const mockMetadata = {
        data: {
          characterId: 'cache-test',
          scriptVariant: 'JAPANESE_KANJI',
          writingStandard: 'JOYO',
          datasetVersion: '1.0.0',
          strokeCount: 1,
          directionVerified: true,
          qualityStatus: 'VERIFIED',
          coordinateSystem: { width: 1024, height: 1024 },
          assetUrl: 'https://example.com/strokes/cache.json',
          checksum: 'sha256:cache',
        },
      };

      const mockAsset = { strokes: [], strokeCount: 0 };

      const { apiClient } = await import('@/lib/api/client');
      vi.mocked(apiClient.get).mockResolvedValueOnce(mockMetadata);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockAsset),
      });

      await getStrokeData('cache-test');
      expect(getStrokeDataCacheSize()).toBe(1);

      clearStrokeDataCache();
      expect(getStrokeDataCacheSize()).toBe(0);
    });
  });
});
