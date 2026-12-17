/**
 * Character detail view (PRD 10.4, E03-03, E03-04, E03-05).
 *
 * Layout:
 * - Big glyph
 * - Meaning summary
 * - Readings grouped by type (Onyomi / Kunyomi / Pinyin / Zhuyin)
 * - Metadata: stroke count, radical, script variant
 * - Vocabulary list with furigana (Japanese) or spaced pinyin (Chinese)
 * - Action buttons: Watch Animation, Practice Writing
 */

'use client';

import Link from 'next/link';
import type {
  CharacterReading,
  CharacterSentence,
  CharacterVocabularyItem,
} from '@kanjihanzi/shared';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  groupReadings,
  useCharacterDetail,
  useCharacterVocabulary,
} from '@/features/characters/api/queries';
import { Furigana, VocabularyTerm } from '@/features/characters/components/Furigana';
import { scriptVariantLabel } from '@/features/characters/components/CharacterCard';
import { RadicalComponentChips } from '@/lib/hanzi/RadicalComponentChips';

const buttonSizes = {
  default: 'h-10 px-4 py-2 text-sm',
  lg: 'h-11 rounded-md px-8 text-base',
} as const;

interface CharacterDetailProps {
  characterId: string;
}

export function CharacterDetail({ characterId }: CharacterDetailProps) {
  const { data: character, isLoading, isError, error } = useCharacterDetail(characterId);
  const { data: vocabulary, isLoading: vocabLoading } = useCharacterVocabulary(characterId);

  if (isLoading) {
    return <CharacterDetailSkeleton />;
  }

  if (isError || !character) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center"
        role="alert"
      >
        <p className="font-medium text-destructive">Could not load character.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {error instanceof Error
            ? error.message
            : 'The character may not exist or the API is unavailable.'}
        </p>
        <Link href="/characters" className={cn(buttonVariants.outline, 'mt-4')}>
          Back to dictionary
        </Link>
      </div>
    );
  }

  const readingGroups = groupReadings(character.readings);
  const rawPrimaryMeaning =
    character.meaningSummary ?? character.meanings[0]?.meaning;
  const primaryMeaning =
    rawPrimaryMeaning && rawPrimaryMeaning !== character.glyph
      ? rawPrimaryMeaning
      : null;
  // Render at most three example sentences on the detail page.
  const sentences = (character.sentences ?? []).slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Hero: big glyph + meaning */}
      <section className="text-center">
        <div
          className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl border border-border bg-card text-8xl font-serif shadow-sm md:h-64 md:w-64 md:text-9xl"
          aria-label={`Character ${character.glyph}`}
        >
          {character.glyph}
        </div>
        <h2 className="mt-6 text-2xl font-semibold md:text-3xl">
          {primaryMeaning ?? '—'}
        </h2>
        {character.meanings.length > 1 && (
          <p className="mt-1 text-muted-foreground">
            {character.meanings
              .slice(1)
              .map((m) => m.meaning)
              .join(', ')}
          </p>
        )}
      </section>

      {/* Metadata badges */}
      <section className="flex flex-wrap items-center justify-center gap-2">
        <Badge variant="secondary">
          {character.strokeCount} stroke{character.strokeCount === 1 ? '' : 's'}
        </Badge>
        <Badge variant="outline">{scriptVariantLabel(character.scriptVariant)}</Badge>
        {character.writingStandard && <Badge variant="outline">{character.writingStandard}</Badge>}
      </section>

      {/* Radical & component chips */}
      <RadicalComponentChips
        glyph={character.glyph}
        apiRadical={character.radical}
        className="flex flex-col items-center"
      />

      {/* Readings */}
      {readingGroups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Readings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {readingGroups.map((group) => (
              <ReadingGroupRow key={group.type} group={group} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Vocabulary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Vocabulary</CardTitle>
        </CardHeader>
        <CardContent>
          {vocabLoading ? (
            <div className="space-y-2" aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : vocabulary && vocabulary.length > 0 ? (
            <VocabularyList items={vocabulary} />
          ) : (
            <p className="text-sm text-muted-foreground">No vocabulary examples available yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Example sentences (hidden when the character has none) */}
      {sentences.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Example sentences</CardTitle>
          </CardHeader>
          <CardContent>
            <SentenceList items={sentences} />
          </CardContent>
        </Card>
      )}

      <Separator />

      {/* Action buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href={`/practice/${character.id}?mode=animation`}
          className={cn(buttonVariants.default, buttonSizes.lg)}
        >
          Watch Animation
        </Link>
        <Link
          href={`/practice/${character.id}`}
          className={cn(buttonVariants.outline, buttonSizes.lg)}
        >
          Practice Writing
        </Link>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sub-components                                                              */
/* -------------------------------------------------------------------------- */

function ReadingGroupRow({
  group,
}: {
  group: { type: CharacterReading['type']; label: string; values: string[] };
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-sm font-medium text-muted-foreground">{group.label}:</span>
      <span className="text-base">
        {group.values.map((value, idx) => (
          <span key={`${group.type}-${idx}`}>
            {idx > 0 && <span className="mx-1 text-muted-foreground">·</span>}
            <span className="font-medium">{value}</span>
          </span>
        ))}
      </span>
    </div>
  );
}

function VocabularyList({ items }: { items: CharacterVocabularyItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0"
        >
          <div className="flex flex-col gap-0.5">
            <VocabularyTerm item={item} className="text-lg" />
            {item.reading && item.language !== 'ja' && (
              <span className="text-xs text-muted-foreground">{item.reading}</span>
            )}
          </div>
          <span className="text-right text-sm text-muted-foreground">{item.meaning}</span>
        </li>
      ))}
    </ul>
  );
}

/** Up to three example sentences: text, reading (when present) and meaning. */
function SentenceList({ items }: { items: CharacterSentence[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((sentence, index) => (
        <li key={`${sentence.text}-${index}`} className="py-3 first:pt-0 last:pb-0">
          <p className="text-base">{sentence.text}</p>
          {sentence.reading && (
            <p className="mt-0.5 text-sm text-muted-foreground">{sentence.reading}</p>
          )}
          <p className="mt-0.5 text-sm text-muted-foreground">{sentence.meaning}</p>
        </li>
      ))}
    </ul>
  );
}

function CharacterDetailSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="flex flex-col items-center gap-4">
        <Skeleton className="h-48 w-48 rounded-2xl md:h-64 md:w-64" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex justify-center gap-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-6 w-32 rounded-full" />
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}
