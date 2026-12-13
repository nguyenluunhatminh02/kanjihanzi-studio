/**
 * Character dictionary & detail data layer (TanStack Query).
 * Contracts from @kanjihanzi/shared (PRD sections 20.4–20.5).
 */

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type {
  ApiSuccess,
  CharacterDetail,
  CharacterReading,
  CharacterSummary,
  CharacterVocabularyItem,
  ListCharactersQuery,
  PaginatedApiSuccess,
  ScriptVariant,
} from "@kanjihanzi/shared";
import { apiClient } from "@/lib/api/client";

/**
 * Dictionary list query.
 * Extends the shared ListCharactersQuery with a script-variant filter required
 * by the dictionary UI (PRD 10.4 / E03-02).
 * TODO(shared): promote `scriptVariant` onto ListCharactersQuery once the API
 * supports the parameter (apps/api characters module).
 */
export interface CharacterDictionaryQuery extends ListCharactersQuery {
  scriptVariant?: ScriptVariant;
}

/** Stable query keys for cache invalidation and sharing. */
export const characterKeys = {
  all: ["characters"] as const,
  list: (query: CharacterDictionaryQuery) =>
    ["characters", "list", query] as const,
  detail: (id: string) => ["characters", "detail", id] as const,
  vocabulary: (id: string) => ["characters", "vocabulary", id] as const,
};

/** Serialize defined query fields into a URL search string. */
export function buildQueryString(
  query: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * GET /characters — cursor-paginated search/filter (PRD 20.4, 20.10).
 * TODO(api): wire the NestJS characters module; until then the contract matches
 * packages/shared PaginatedApiSuccess<CharacterSummary>.
 */
export async function fetchCharacters(
  query: CharacterDictionaryQuery,
): Promise<PaginatedApiSuccess<CharacterSummary>> {
  return apiClient.get<PaginatedApiSuccess<CharacterSummary>>(
    `/characters${buildQueryString({ ...query })}`,
  );
}

/** GET /characters/:id — full detail payload (PRD 20.4). */
export async function fetchCharacterDetail(
  id: string,
): Promise<CharacterDetail> {
  const res = await apiClient.get<ApiSuccess<CharacterDetail>>(
    `/characters/${encodeURIComponent(id)}`,
  );
  return res.data;
}

/** GET /characters/:id/vocabulary — example words for the character (PRD 20.4). */
export async function fetchCharacterVocabulary(
  id: string,
): Promise<CharacterVocabularyItem[]> {
  const res = await apiClient.get<ApiSuccess<CharacterVocabularyItem[]>>(
    `/characters/${encodeURIComponent(id)}/vocabulary`,
  );
  return res.data;
}

/**
 * Infinite cursor pagination over the dictionary grid.
 * Filters are part of the query key so changing them resets the cursor chain.
 */
export function useCharacterDictionary(query: CharacterDictionaryQuery) {
  return useInfiniteQuery({
    queryKey: characterKeys.list(query),
    queryFn: ({ pageParam }) =>
      fetchCharacters({ ...query, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.page.nextCursor ?? undefined,
  });
}

export function useCharacterDetail(id: string) {
  return useQuery({
    queryKey: characterKeys.detail(id),
    queryFn: () => fetchCharacterDetail(id),
    enabled: id.length > 0,
  });
}

export function useCharacterVocabulary(id: string) {
  return useQuery({
    queryKey: characterKeys.vocabulary(id),
    queryFn: () => fetchCharacterVocabulary(id),
    enabled: id.length > 0,
  });
}

/** Reading-type display labels used across detail and cards. */
const READING_TYPE_ORDER: CharacterReading["type"][] = [
  "ONYOMI",
  "KUNYOMI",
  "PINYIN",
  "ZHUYIN",
  "OTHER",
];

const READING_TYPE_LABELS: Record<CharacterReading["type"], string> = {
  ONYOMI: "Onyomi",
  KUNYOMI: "Kunyomi",
  PINYIN: "Pinyin",
  ZHUYIN: "Zhuyin",
  OTHER: "Reading",
};

export interface ReadingGroup {
  type: CharacterReading["type"];
  label: string;
  values: string[];
}

/** Group flat reading rows by type, preserving PRD display order. */
export function groupReadings(readings: CharacterReading[]): ReadingGroup[] {
  const byType = new Map<CharacterReading["type"], string[]>();
  for (const reading of readings) {
    const bucket = byType.get(reading.type) ?? [];
    bucket.push(reading.value);
    byType.set(reading.type, bucket);
  }
  return READING_TYPE_ORDER.filter(
    (type) => (byType.get(type)?.length ?? 0) > 0,
  ).map((type) => ({
    type,
    label: READING_TYPE_LABELS[type],
    values: byType.get(type) ?? [],
  }));
}

/** Compact readings line for dictionary cards. */
export function formatReadingsPreview(summary: CharacterSummary): string {
  const parts: string[] = [];
  if (summary.readings.onyomi?.length) {
    parts.push(summary.readings.onyomi.join("、"));
  }
  if (summary.readings.kunyomi?.length) {
    parts.push(summary.readings.kunyomi.join("、"));
  }
  if (summary.readings.pinyin?.length) {
    parts.push(summary.readings.pinyin.join(", "));
  }
  if (summary.readings.zhuyin?.length) {
    parts.push(summary.readings.zhuyin.join(", "));
  }
  return parts.join(" · ");
}
