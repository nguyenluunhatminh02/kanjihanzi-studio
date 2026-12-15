/**
 * Sentence analysis view showing the original sentence and character grid.
 */

'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { CharacterSequence } from './CharacterSequence';
import { useSentencePracticeStore } from '../stores/sentence-practice.store';
import { clearGuestToken } from '../services/practice-session.service';
import type { SentenceAnalysisCharacter } from '../types';
import { useRouter } from 'next/navigation';

export function SentenceAnalysis() {
  const router = useRouter();
  const { originalText, characters, sessionId, reset } = useSentencePracticeStore();

  const handleBack = () => {
    // Drop the guest secret so the abandoned session is not reused.
    if (sessionId) {
      clearGuestToken(sessionId);
    }
    reset();
    // Use the Next router so useSearchParams re-renders (raw pushState
    // does not notify the App Router and leaves the analysis view mounted).
    router.replace('/practice/sentence');
  };

  const handleCharacterClick = (character: SentenceAnalysisCharacter) => {
    if (character.status === 'UNSUPPORTED' || !character.characterId) {
      return;
    }

    // Navigate to the sentence workspace route for this character position
    router.push(`/practice/sentence/${sessionId}/character/${character.position}`);
  };

  if (!sessionId || characters.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>Sentence Analysis</CardTitle>
            <CardDescription>Practice each character in your sentence</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            New Sentence
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Original sentence display */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Original Sentence</p>
          <div className="rounded-lg border bg-muted/50 p-4">
            <p className="text-lg font-mono leading-relaxed break-words">{originalText}</p>
          </div>
        </div>

        {/* Character sequence */}
        <CharacterSequence characters={characters} onCharacterClick={handleCharacterClick} />
      </CardContent>
    </Card>
  );
}
