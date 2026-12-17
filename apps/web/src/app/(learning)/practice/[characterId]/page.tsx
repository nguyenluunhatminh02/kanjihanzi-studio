'use client';

/**
 * Writing Practice route (PRD sections 8.1, 10.5-10.6).
 *
 * /practice/[characterId]?lessonId=…
 *
 * Loads stroke geometry and character/lesson context, then mounts the
 * PracticeWorkspace which owns the canvas engine, evaluation and attempt
 * persistence (server for signed-in learners, IndexedDB for guests).
 */

import { useMemo } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { PracticeWorkspace } from '@/features/writing/PracticeWorkspace';
import { usePracticeSession } from '@/features/writing/usePracticeSession';
import {
  usePracticeCharacter,
  usePracticeLesson,
  usePracticeStrokeData,
} from '@/features/writing/api';

/** Meaning shown in the header: first English gloss, else summary.
 *  Returns null when the meaning is empty or equals the glyph (placeholder). */
function pickMeaning(
  glyph: string,
  meanings: { meaning: string; language: string }[] | undefined,
  meaningSummary: string | undefined,
): string | null {
  let candidate: string | null = null;
  if (meanings && meanings.length > 0) {
    const english = meanings.find((m) => m.language === 'en');
    candidate = (english ?? meanings[0]).meaning;
  } else {
    candidate = meaningSummary ?? null;
  }
  if (!candidate || candidate === glyph) return null;
  return candidate;
}

export default function PracticeCharacterPage() {
  const params = useParams<{ characterId: string }>();
  const searchParams = useSearchParams();
  const characterId = params.characterId;
  const lessonId = searchParams.get('lessonId');
  const modeParam = searchParams.get('mode');

  const strokeQuery = usePracticeStrokeData(characterId);
  const characterQuery = usePracticeCharacter(characterId);
  const lessonQuery = usePracticeLesson(lessonId);

  const strokeData = strokeQuery.data ?? null;
  const character = characterQuery.data ?? null;
  const lesson = lessonQuery.data ?? null;

  const session = usePracticeSession({
    characterId,
    lessonId: lessonId ?? undefined,
    strokeData,
    initialMode: modeParam === 'animation' ? 'ANIMATION' : 'TRACE',
  });

  // Character position within the lesson (PRD 10.5 "Character 1/5").
  const characterPosition = useMemo(() => {
    if (!lesson || !characterId) return null;
    const index = lesson.characters.findIndex((c) => c.characterId === characterId);
    if (index < 0) return null;
    return { current: index + 1, total: lesson.characters.length };
  }, [lesson, characterId]);

  // Next character inside the same lesson, if any (PRD 10.6).
  const nextCharacterHref = useMemo(() => {
    if (!lesson || !characterId) return null;
    const index = lesson.characters.findIndex((c) => c.characterId === characterId);
    if (index < 0 || index + 1 >= lesson.characters.length) return null;
    const next = lesson.characters[index + 1];
    const query = lessonId ? `?lessonId=${encodeURIComponent(lessonId)}` : '';
    return `/practice/${next.characterId}${query}`;
  }, [lesson, characterId, lessonId]);

  const glyph = character?.glyph ?? '';
  const meaning = pickMeaning(glyph, character?.meanings, character?.meaningSummary);

  const isLoading = strokeQuery.isLoading || (Boolean(lessonId) && lessonQuery.isLoading);

  const errorMessage = strokeQuery.isError
    ? strokeQuery.error instanceof Error
      ? strokeQuery.error.message
      : 'Could not load stroke data for this character.'
    : null;

  const lessonTitle = lesson?.title ?? null;

  // Trace mode: highlight the expected stroke index
  const highlightStrokeIndex =
    session.mode === 'TRACE' ? session.traceState.expectedStrokeIndex : null;

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="sr-only">Writing Practice</h1>
      <PracticeWorkspace
        characterId={characterId}
        lessonId={lessonId}
        lessonTitle={lessonTitle}
        characterPosition={characterPosition}
        glyph={glyph}
        meaning={meaning}
        readings={character?.readings}
        language={character?.language === 'ja' ? 'JAPANESE' : character?.language === 'zh' ? 'CHINESE' : undefined}
        scriptVariant={character?.scriptVariant}
        level={lesson?.levelId ?? null}
        strokeData={strokeData}
        isLoading={isLoading}
        errorMessage={errorMessage}
        mode={session.mode}
        showGuide={session.showGuide}
        phase={session.phase}
        strokes={session.strokes}
        evaluation={session.evaluation}
        saveStatus={session.saveStatus}
        saveError={session.saveError}
        isSubmitting={session.isSubmitting}
        strokeCurrent={session.strokeCountLabel.current}
        strokeTotal={session.strokeCountLabel.total}
        canSubmit={session.canSubmit}
        onModeChange={session.setMode}
        onShowHint={session.showHint}
        onReplay={session.replayAnimation}
        onUndo={() => {
          const root = document.querySelector<HTMLElement>('[data-canvas-root]');
          root?.dispatchEvent(new CustomEvent('canvas:undo'));
        }}
        onClear={() => {
          const root = document.querySelector<HTMLElement>('[data-canvas-root]');
          root?.dispatchEvent(new CustomEvent('canvas:clear'));
        }}
        onSubmit={() => void session.submit()}
        onRetry={session.retry}
        onStrokesChange={session.onStrokesChange}
        hasNextCharacter={Boolean(nextCharacterHref)}
        nextCharacterHref={nextCharacterHref}
        highlightStrokeIndex={highlightStrokeIndex}
      />
    </div>
  );
}
