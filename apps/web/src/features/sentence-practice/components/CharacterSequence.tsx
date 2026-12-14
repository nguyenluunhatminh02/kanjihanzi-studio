/**
 * Grid display of character cards with filtering and selection controls.
 */

'use client';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CharacterCard } from './CharacterCard';
import { useSentencePracticeStore } from '../stores/sentence-practice.store';
import type { SentenceAnalysisCharacter } from '../types';
import { useMemo } from 'react';

interface CharacterSequenceProps {
  characters: SentenceAnalysisCharacter[];
  onCharacterClick?: (character: SentenceAnalysisCharacter) => void;
}

export function CharacterSequence({ characters, onCharacterClick }: CharacterSequenceProps) {
  const { filters, selectionMode, setFilters, setSelectionMode } = useSentencePracticeStore();

  // Calculate statistics
  const stats = useMemo(() => {
    const total = characters.length;
    const unsupported = characters.filter((c) => c.status === 'UNSUPPORTED').length;
    const completed = characters.filter((c) => c.status === 'COMPLETED').length;
    const practiceable = total - unsupported;
    const percent = practiceable > 0 ? Math.round((completed / practiceable) * 100) : 0;

    return { total, unsupported, completed, practiceable, percent };
  }, [characters]);

  // Apply filters
  const filteredCharacters = useMemo(() => {
    return characters.filter((char) => {
      if (filters.hideUnsupported && char.status === 'UNSUPPORTED') return false;
      if (filters.hideCompleted && char.status === 'COMPLETED') return false;
      return true;
    });
  }, [characters, filters]);

  if (characters.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <p className="text-muted-foreground">No characters to display.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progress overview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Overall Progress</span>
          <span className="text-muted-foreground">
            {stats.completed} / {stats.practiceable} characters ({stats.percent}%)
          </span>
        </div>
        <Progress value={stats.percent} className="h-2" />
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>Total: {stats.total}</span>
          <span>Practiceable: {stats.practiceable}</span>
          <span>Unsupported: {stats.unsupported}</span>
        </div>
      </div>

      {/* Selection mode */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <Label className="shrink-0">Practice Mode</Label>
          <Tabs
            value={selectionMode}
            onValueChange={(value) => setSelectionMode(value as 'sequential' | 'free')}
          >
            {/* inline-flex (not grid) keeps both triggers side-by-side as one segmented control */}
            <TabsList className="h-9">
              <TabsTrigger value="sequential" className="px-4">
                Sequential
              </TabsTrigger>
              <TabsTrigger value="free" className="px-4">
                Free Selection
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <p className="text-xs text-muted-foreground">
          {selectionMode === 'sequential'
            ? 'Practice characters in order from first to last.'
            : 'Click any character to practice it in any order.'}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={filters.hideUnsupported}
            onChange={(e) => setFilters({ hideUnsupported: e.target.checked })}
            className="h-4 w-4 rounded border-input"
          />
          Hide unsupported
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={filters.hideCompleted}
            onChange={(e) => setFilters({ hideCompleted: e.target.checked })}
            className="h-4 w-4 rounded border-input"
          />
          Hide completed
        </label>
      </div>

      {/* Character grid */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {filteredCharacters.map((char) => (
          <CharacterCard
            key={`${char.position}-${char.character}`}
            character={char}
            onClick={onCharacterClick ? () => onCharacterClick(char) : undefined}
            disabled={selectionMode === 'sequential' && char.status === 'UNSUPPORTED'}
          />
        ))}
      </div>

      {filteredCharacters.length === 0 && (
        <div className="rounded-lg border border-dashed p-6 text-center">
          <p className="text-sm text-muted-foreground">No characters match the current filters.</p>
          <Button
            variant="link"
            size="sm"
            onClick={() => setFilters({ hideUnsupported: false, hideCompleted: false })}
            className="mt-2"
          >
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );
}
