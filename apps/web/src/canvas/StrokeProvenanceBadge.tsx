'use client';

/**
 * StrokeProvenanceBadge — small provenance chip for the practice surface.
 *
 * Shows dataset source name + version + validation status (e.g.
 * "KanjiVG · seed-2026.01 · VERIFIED") so learners can see where stroke
 * geometry comes from. Purely presentational: `pointer-events-none` keeps
 * it from blocking drawing input, and it renders identically for
 * ANIMATION, TRACE and FREEHAND modes because it lives outside the
 * mode-conditional layers.
 *
 * Fallbacks (PRD: "language-default source + qualityStatus"): when the
 * API/asset did not surface a source name, derive one from the script
 * variant so the badge still says something truthful.
 */

import type { CharacterStrokeData, StrokeQualityStatus } from '@kanjihanzi/shared';

export interface StrokeProvenanceBadgeProps {
  strokeData: CharacterStrokeData;
  /** Extra class names merged onto the chip (positioning hooks). */
  className?: string;
}

/** Language-default source when metadata lacks an explicit source name. */
const DEFAULT_SOURCE_BY_SCRIPT: Record<string, string> = {
  JAPANESE_KANJI: 'KanjiVG',
  CHINESE_SIMPLIFIED: 'hanzi-writer-data',
  CHINESE_TRADITIONAL: 'hanzi-writer-data',
};

/** Human-readable label for a quality status. */
const STATUS_LABEL: Record<StrokeQualityStatus, string> = {
  VERIFIED: 'VERIFIED',
  REVIEWED: 'REVIEWED',
  UNVERIFIED: 'UNVERIFIED',
};

/** Status chip colour: green for verified, amber for reviewed, muted otherwise. */
const STATUS_CLASS: Record<StrokeQualityStatus, string> = {
  VERIFIED: 'text-emerald-600 dark:text-emerald-400',
  REVIEWED: 'text-amber-600 dark:text-amber-400',
  UNVERIFIED: 'text-muted-foreground',
};

/**
 * Aggregate set-level quality status. Prefers the explicit set-level
 * field; otherwise falls back to the worst per-stroke status so an
 * unreviewed stroke never hides behind a reviewed sibling.
 */
export function resolveQualityStatus(
  strokeData: Pick<CharacterStrokeData, 'qualityStatus' | 'strokes'>,
): StrokeQualityStatus {
  if (strokeData.qualityStatus) return strokeData.qualityStatus;

  const statuses = strokeData.strokes.map((s) => s.qualityStatus);
  if (statuses.length === 0) return 'UNVERIFIED';
  if (statuses.includes('UNVERIFIED')) return 'UNVERIFIED';
  if (statuses.includes('REVIEWED')) return 'REVIEWED';
  return 'VERIFIED';
}

/** Resolve the display source name (metadata → language default). */
export function resolveSourceName(
  strokeData: Pick<CharacterStrokeData, 'sourceName' | 'scriptVariant'>,
): string {
  return (
    strokeData.sourceName?.trim() ||
    DEFAULT_SOURCE_BY_SCRIPT[strokeData.scriptVariant] ||
    'Stroke dataset'
  );
}

/**
 * Subtle provenance chip. Intended for top-right of the writing surface
 * (pointer-events-none) or under the canvas — never intercepts pointer
 * input on the drawing area.
 */
export function StrokeProvenanceBadge({ strokeData, className = '' }: StrokeProvenanceBadgeProps) {
  const source = resolveSourceName(strokeData);
  const version = strokeData.datasetVersion;
  const status = resolveQualityStatus(strokeData);

  return (
    <span
      data-testid="stroke-provenance-badge"
      aria-label={`Stroke data provenance: ${source}, version ${version}, status ${STATUS_LABEL[status]}`}
      className={`pointer-events-none inline-flex select-none items-center gap-1 rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-[10px] font-medium leading-none text-muted-foreground backdrop-blur-sm ${className}`}
    >
      <span className="text-foreground/80">{source}</span>
      <span aria-hidden="true" className="opacity-40">
        ·
      </span>
      <span className="font-normal opacity-80">{version}</span>
      <span aria-hidden="true" className="opacity-40">
        ·
      </span>
      <span className={`font-semibold ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>
    </span>
  );
}

export default StrokeProvenanceBadge;
