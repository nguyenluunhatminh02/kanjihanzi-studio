'use client';

import { filterReadingsByLanguage } from './filterReadingsByLanguage';

interface CharacterInfoPanelProps {
  glyph: string;
  strokeCount: number;
  readings?: Array<{ type: string; value: string }>;
  meanings?: string[];
  language?: 'JAPANESE' | 'CHINESE';
  scriptVariant?: string;
}

/**
 * Character information panel displayed above the canvas (PRD 10.5).
 * Shows glyph, meaning, readings (Onyomi/Kunyomi for Japanese, Pinyin for Chinese),
 * stroke count, and learning level.
 */
export function CharacterInfoPanel({
  glyph,
  strokeCount,
  readings = [],
  meanings = [],
  language = 'JAPANESE',
  scriptVariant,
}: CharacterInfoPanelProps) {
  const { primary, secondary } = filterReadingsByLanguage(
    readings as any,
    language,
    scriptVariant as any
  );

  return (
    <div
      className="rounded-lg border border-border bg-card p-4 space-y-3"
      data-testid="character-info-panel"
    >
      {/* Main glyph + meaning */}
      <div className="flex items-start gap-4">
        <div className="text-6xl font-bold text-foreground leading-none">{glyph}</div>
        <div className="flex-1 space-y-1">
          {meanings.length > 0 && (
            <p className="text-lg text-muted-foreground">
              {meanings
                .filter((m) => m && m !== glyph)
                .join(', ') || '—'}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {strokeCount} {strokeCount === 1 ? 'stroke' : 'strokes'}
          </p>
        </div>
      </div>

      {/* Readings */}
      {primary.length > 0 && (
        <div className="space-y-2">
          {language === 'JAPANESE' && (
            <>
              {primary.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Onyomi (音読み)
                  </span>
                  <p className="text-base text-foreground mt-0.5">
                    {primary.map((r) => r.value).join(', ')}
                  </p>
                </div>
              )}
              {secondary.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Kunyomi (訓読み)
                  </span>
                  <p className="text-base text-foreground mt-0.5">
                    {secondary.map((r) => r.value).join(', ')}
                  </p>
                </div>
              )}
            </>
          )}
          {language === 'CHINESE' && (
            <div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Pinyin (拼音)
              </span>
              <p className="text-base text-foreground mt-0.5">
                {primary.map((r) => r.value).join(', ')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
