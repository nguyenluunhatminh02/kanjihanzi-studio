'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ContentStatus, LanguageCode, ScriptVariant } from '@kanjihanzi/shared';
import { useAdminCharacters } from '@/lib/api/hooks/useAdmin';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui';
import {
  LANGUAGE_LABELS,
  SCRIPT_VARIANT_LABELS,
  statusBadgeVariant,
} from '@/features/admin/labels';

const STATUS_OPTIONS: Array<{ value: ContentStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const LANGUAGE_OPTIONS: Array<{ value: LanguageCode | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All languages' },
  { value: 'ja', label: LANGUAGE_LABELS.ja },
  { value: 'zh', label: LANGUAGE_LABELS.zh },
];

const SCRIPT_OPTIONS: Array<{ value: ScriptVariant | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All scripts' },
  { value: 'JAPANESE_KANJI', label: SCRIPT_VARIANT_LABELS.JAPANESE_KANJI },
  {
    value: 'CHINESE_SIMPLIFIED',
    label: SCRIPT_VARIANT_LABELS.CHINESE_SIMPLIFIED,
  },
  {
    value: 'CHINESE_TRADITIONAL',
    label: SCRIPT_VARIANT_LABELS.CHINESE_TRADITIONAL,
  },
];

/**
 * Admin character list with search and filters (PRD 29.1, E09-02).
 * Debounces free-text search into the query key so each keystroke does not
 * fire a request.
 */
export function CharactersList() {
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [language, setLanguage] = useState<LanguageCode | 'ALL'>('ALL');
  const [scriptVariant, setScriptVariant] = useState<ScriptVariant | 'ALL'>('ALL');
  const [status, setStatus] = useState<ContentStatus | 'ALL'>('ALL');
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => setQ(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error } = useAdminCharacters({
    q: q || undefined,
    language: language === 'ALL' ? undefined : language,
    scriptVariant: scriptVariant === 'ALL' ? undefined : scriptVariant,
    status: status === 'ALL' ? undefined : status,
    limit,
  });

  const characters = data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search & filter</CardTitle>
          <CardDescription>
            Free text matches glyph or meaning summary. Filters combine with AND.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="character-search"
                className="text-sm font-medium leading-none"
              >
                Search
              </label>
              <Input
                id="character-search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Glyph or meaning…"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="character-language"
                className="text-sm font-medium leading-none"
              >
                Language
              </label>
              <Select
                value={language}
                onValueChange={(v) => setLanguage(v as LanguageCode | 'ALL')}
              >
                <SelectTrigger id="character-language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="character-script"
                className="text-sm font-medium leading-none"
              >
                Script
              </label>
              <Select
                value={scriptVariant}
                onValueChange={(v) => setScriptVariant(v as ScriptVariant | 'ALL')}
              >
                <SelectTrigger id="character-script">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCRIPT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="character-status"
                className="text-sm font-medium leading-none"
              >
                Status
              </label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as ContentStatus | 'ALL')}
              >
                <SelectTrigger id="character-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Characters</CardTitle>
              <CardDescription>
                {isLoading
                  ? 'Loading…'
                  : isError
                    ? 'Failed to load characters'
                    : `${characters.length} record${characters.length === 1 ? '' : 's'}${characters.length >= limit ? ` (first ${limit})` : ''}`}
              </CardDescription>
            </div>
            <Link
              href="/admin/characters/new"
              className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              New character
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Loading characters">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <p className="font-medium">Could not load characters</p>
              <p className="mt-1">
                {error instanceof Error ? error.message : 'Unknown error'}. The
                GET /admin/characters endpoint may not be implemented yet.
              </p>
            </div>
          ) : characters.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No characters match the current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Glyph</th>
                    <th className="py-2 pr-3 font-medium">Language</th>
                    <th className="py-2 pr-3 font-medium">Script</th>
                    <th className="py-2 pr-3 font-medium">Strokes</th>
                    <th className="py-2 pr-3 font-medium">Summary</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Updated</th>
                    <th className="py-2 font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {characters.map((character) => (
                    <tr
                      key={character.id}
                      className="border-b border-border/50 last:border-0"
                    >
                      <td className="py-2.5 pr-3">
                        <span
                          className="text-xl font-serif"
                          aria-label={`Glyph ${character.glyph}`}
                        >
                          {character.glyph}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {LANGUAGE_LABELS[character.languageCode] ??
                          character.languageCode}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {SCRIPT_VARIANT_LABELS[character.scriptVariant] ??
                          character.scriptVariant}
                      </td>
                      <td className="py-2.5 pr-3">{character.strokeCount}</td>
                      <td className="max-w-[12rem] truncate py-2.5 pr-3 text-muted-foreground">
                        {character.meaningSummary ?? '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={statusBadgeVariant(character.status)}>
                          {character.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {new Date(character.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 text-right">
                        <Link
                          href={`/admin/characters/${character.id}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!isLoading && !isError && characters.length >= limit ? (
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLimit((n) => n + 20)}
              >
                Load more ({characters.length} shown)
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
