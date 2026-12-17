'use client';

/**
 * Sentence practice character route.
 *
 * /practice/sentence/[sessionId]/character/[position]
 *
 * Loads the session, resolves the character at the route position, and mounts
 * the guided writing workspace.
 */

import { useParams } from 'next/navigation';
import { PracticeWorkspace } from '@/features/sentence-practice/components/PracticeWorkspace';
import { usePracticeSessionSentence } from '@/features/sentence-practice/hooks/usePracticeSessionSentence';

export default function SentencePracticeCharacterPage() {
  const params = useParams<{ sessionId: string; position: string }>();
  const sessionId = params.sessionId;
  const position = parseInt(params.position, 10);

  const session = usePracticeSessionSentence({ sessionId, position });

  if (!session.session && !session.isLoading && !session.isError) {
    return null;
  }

  const characters = session.session?.characters ?? [];
  const originalText = session.session?.session.originalText ?? '';

  return (
    <PracticeWorkspace
      sessionId={sessionId}
      originalText={originalText}
      characters={characters.map((c) => ({
        position: c.position,
        character: c.character,
        characterId: c.characterId,
        practiceStatus: c.practiceStatus,
        strokeDataStatus: c.strokeDataStatus,
      }))}
      currentPosition={position}
      currentCharacter={
        session.character
          ? {
              position: session.character.position,
              character: session.character.character,
              characterId: session.character.characterId,
              practiceStatus: session.character.practiceStatus,
              strokeDataStatus: session.character.strokeDataStatus,
            }
          : null
      }
      characterId={session.characterId}
      isUnsupported={session.isUnsupported}
      strokeData={session.strokeData}
      strokeDataError={session.strokeDataQuery.isError}
      onRetryStrokeData={() => void session.strokeDataQuery.refetch()}
      isLoading={session.isLoading}
      errorMessage={session.error}
      mode={session.mode}
      setMode={session.setMode}
      showGuide={session.showGuide}
      toggleGuide={session.toggleGuide}
      showHint={session.showHint}
      replayAnimation={session.replayAnimation}
      strokes={session.strokes}
      onStrokesChange={session.onStrokesChange}
      strokeCountLabel={session.strokeCountLabel}
      canSubmit={session.canSubmit}
      phase={session.phase}
      evaluation={session.evaluation}
      saveStatus={session.saveStatus}
      saveError={session.saveError}
      isCompleting={session.isCompleting}
      completeError={session.completeError}
      submit={session.submit}
      resetAttempt={session.resetAttempt}
      autoAdvance={session.autoAdvance}
      setAutoAdvance={session.setAutoAdvance}
      progress={session.progress}
      traceState={session.traceState}
      language={session.language}
      nextPosition={session.nextPosition}
      prevPosition={session.prevPosition}
      isSentenceComplete={session.isSentenceComplete}
    />
  );
}
