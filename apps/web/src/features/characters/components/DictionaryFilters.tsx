/**
 * Filter controls for the character dictionary (PRD 10.4 / E03-02).
 *
 * - Language: All / Japanese / Chinese
 * - Script variant: All / Japanese Kanji / Simplified / Traditional
 * - Level: dynamic based on selected language
 *
 * All filters are optional; undefined means "no filter".
 *
 * Radix Select reserves the empty string for clearing the selection and
 * throws when a Select.Item uses value="". A sentinel value stands in for
 * "no filter" and is mapped back to undefined on change.
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import type { LanguageCode, ScriptVariant } from '@kanjihanzi/shared';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CharacterDictionaryQuery } from '@/features/characters/api/queries';

interface DictionaryFiltersProps {
  query: CharacterDictionaryQuery;
  onQueryChange: (next: CharacterDictionaryQuery) => void;
}

const ALL = '__all__';

const LANGUAGE_OPTIONS: { value: LanguageCode | typeof ALL; label: string }[] = [
  { value: ALL, label: 'All languages' },
  { value: 'ja', label: 'Japanese' },
  { value: 'zh', label: 'Chinese' },
];

const SCRIPT_OPTIONS: { value: ScriptVariant | typeof ALL; label: string }[] = [
  { value: ALL, label: 'All scripts' },
  { value: 'JAPANESE_KANJI', label: 'Japanese Kanji' },
  { value: 'CHINESE_SIMPLIFIED', label: 'Simplified Chinese' },
  { value: 'CHINESE_TRADITIONAL', label: 'Traditional Chinese' },
];

const JAPANESE_LEVELS: { value: string; label: string }[] = [
  { value: 'N5', label: 'N5 — Beginner' },
  { value: 'N4', label: 'N4 — Elementary' },
  { value: 'N3', label: 'N3 — Intermediate' },
  { value: 'N2', label: 'N2 — Upper-Intermediate' },
  { value: 'N1', label: 'N1 — Advanced' },
];

const CHINESE_LEVELS: { value: string; label: string }[] = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'ELEMENTARY', label: 'Elementary' },
  { value: 'PRE_INTERMEDIATE', label: 'Pre-Intermediate' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'UPPER_INTERMEDIATE', label: 'Upper-Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
];

function getLevelOptions(language: LanguageCode | undefined) {
  if (language === 'ja') return JAPANESE_LEVELS;
  if (language === 'zh') return CHINESE_LEVELS;
  return [...JAPANESE_LEVELS, ...CHINESE_LEVELS];
}

const SEARCH_DEBOUNCE_MS = 300;

export function DictionaryFilters({ query, onQueryChange }: DictionaryFiltersProps) {
  const levelOptions = getLevelOptions(query.language);

  // Local search state: fires the query only after 300ms of quiet typing.
  // IME composition (Vietnamese / Japanese input) is skipped until compositionend.
  const [searchText, setSearchText] = useState(query.q ?? '');
  const composingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync when the parent query changes externally (e.g. reset).
  useEffect(() => {
    setSearchText(query.q ?? '');
  }, [query.q]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const commitSearch = (value: string) => {
    onQueryChange({ ...query, q: value || undefined });
  };

  const handleSearchChange = (raw: string) => {
    setSearchText(raw);
    if (composingRef.current) return; // wait for IME to finish
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      commitSearch(raw);
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleCompositionStart = () => {
    composingRef.current = true;
  };

  const handleCompositionEnd = (raw: string) => {
    composingRef.current = false;
    setSearchText(raw);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      commitSearch(raw);
    }, SEARCH_DEBOUNCE_MS);
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div>
        <label htmlFor="character-search" className="sr-only">
          Search characters
        </label>
        <Input
          id="character-search"
          type="search"
          placeholder="Search by glyph, meaning, or reading…"
          value={searchText}
          onChange={(e) => handleSearchChange(e.target.value)}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={(e) => handleCompositionEnd(e.currentTarget.value)}
          className="h-11"
          autoComplete="off"
        />
      </div>

      {/* Filter row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Select
          value={query.language ?? ALL}
          onValueChange={(value) =>
            onQueryChange({
              ...query,
              language: (value === ALL ? undefined : value) as LanguageCode | undefined,
              // Reset level when language changes (level is language-specific)
              level: undefined,
            })
          }
        >
          <SelectTrigger aria-label="Filter by language">
            <SelectValue placeholder="All languages" />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.scriptVariant ?? ALL}
          onValueChange={(value) =>
            onQueryChange({
              ...query,
              scriptVariant: (value === ALL ? undefined : value) as ScriptVariant | undefined,
            })
          }
        >
          <SelectTrigger aria-label="Filter by script variant">
            <SelectValue placeholder="All scripts" />
          </SelectTrigger>
          <SelectContent>
            {SCRIPT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={query.level ?? ALL}
          onValueChange={(value) =>
            onQueryChange({ ...query, level: value === ALL ? undefined : value })
          }
        >
          <SelectTrigger aria-label="Filter by level">
            <SelectValue placeholder="All levels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All levels</SelectItem>
            {levelOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}