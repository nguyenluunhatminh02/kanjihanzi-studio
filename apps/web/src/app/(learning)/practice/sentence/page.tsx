/**
 * Sentence Practice page (PRD sections 10.7, 16.9).
 * Allows users to paste any Japanese or Chinese sentence and practice each character.
 */

'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  SentenceInput,
  SentenceAnalysis,
  useSentencePracticeStore,
} from '@/features/sentence-practice';
import { useSentenceSession } from '@/features/sentence-practice';

function SentencePracticeContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');

  const { sessionId: storeSessionId, abandoned, setSession } = useSentencePracticeStore();
  const { data: sessionData, isLoading: isLoadingSession } = useSentenceSession(sessionId);

  // Restore session from URL on mount (skipped after an intentional "New Sentence")
  useEffect(() => {
    if (abandoned) return;
    if (sessionId && !storeSessionId && sessionData) {
      setSession(
        sessionData.session.id,
        sessionData.characters.map((char) => ({
          position: char.position,
          character: char.character,
          type: 'KANJI', // Will be updated from actual data
          codePoints: [],
          start: 0,
          end: 0,
          characterId: char.characterId ?? undefined,
          strokeCount: char.strokeCount ?? undefined,
          strokeDataAvailable: char.strokeDataStatus === 'AVAILABLE',
          status: char.practiceStatus,
        })),
        sessionData.session.originalText,
      );
    }
  }, [sessionId, storeSessionId, sessionData, setSession, abandoned]);

  // Show analysis view if we have a live session (not an abandoned one)
  const hasSession = (storeSessionId || sessionId) && !abandoned;

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Sentence Practice</h1>
        <p className="mt-2 text-muted-foreground">
          Paste a sentence to learn every character. We&apos;ll break it down and help you practice each
          one with stroke-order guidance.
        </p>
      </header>

      {isLoadingSession && sessionId ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-4 text-muted-foreground">Loading session...</p>
        </div>
      ) : hasSession ? (
        <SentenceAnalysis />
      ) : (
        <SentenceInput />
      )}
    </div>
  );
}

export default function SentencePracticePage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <div className="rounded-lg border border-dashed p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="mt-4 text-muted-foreground">Loading...</p>
          </div>
        </div>
      }
    >
      <SentencePracticeContent />
    </Suspense>
  );
}
