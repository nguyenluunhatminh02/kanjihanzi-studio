/**
 * Teachable one-sentence feedback tips for stroke error codes.
 *
 * This is the single source of truth for error copy displayed to learners.
 * Each tip is a complete, actionable sentence that tells the learner what
 * went wrong and what to do next, without blame or false precision.
 *
 * Use getStrokeErrorTip() to get context-enriched tips with stroke numbers
 * and glyph interpolation.
 */

import type { StrokeErrorCode } from '../../domain/stroke';

/**
 * Context for enriching error tips with stroke-specific details.
 */
export interface StrokeErrorTipContext {
  /** 1-based stroke number (e.g. 1, 2, 3). */
  strokeNumber?: number;
  /** Character glyph being practiced (e.g. "日", "一"). */
  glyph?: string;
  /** 1-based number of the stroke expected next (for WRONG_ORDER). */
  expectedNextNumber?: number;
}

/**
 * Base teachable one-sentence tips per error code.
 * These are complete sentences without interpolation placeholders.
 */
export const STROKE_ERROR_TIPS: Record<StrokeErrorCode, string> = {
  WRONG_ORDER: 'This stroke is out of order — follow the numbered sequence.',
  WRONG_DIRECTION: 'Stroke went the wrong way — follow the arrow from the start point.',
  START_POINT_MISMATCH: 'Start this stroke at the marked starting point.',
  END_POINT_MISMATCH: 'End the stroke at the expected end point.',
  SHAPE_MISMATCH: 'Follow the guide path more closely to match the reference shape.',
  STROKE_TOO_SHORT: 'Extend the stroke further to reach the expected end point.',
  STROKE_TOO_LONG: 'Stop the stroke at the expected end point — do not continue past it.',
  INSUFFICIENT_COVERAGE: 'Draw along the full reference path — your stroke covered too little.',
};

/**
 * Get a teachable one-sentence tip for a stroke error code, optionally
 * enriched with stroke number and glyph context.
 *
 * @param code - The stroke error code
 * @param context - Optional context for interpolation
 * @returns A complete, actionable sentence
 *
 * @example
 * getStrokeErrorTip('WRONG_DIRECTION')
 * // => "Stroke went the wrong way — follow the arrow from the start point."
 *
 * @example
 * getStrokeErrorTip('WRONG_ORDER', { strokeNumber: 2, expectedNextNumber: 3, glyph: '日' })
 * // => "Stroke 2 is out of order — draw stroke 3 next in 日."
 *
 * @example
 * getStrokeErrorTip('SHAPE_MISMATCH', { strokeNumber: 1 })
 * // => "Stroke 1: follow the guide path more closely to match the reference shape."
 */
export function getStrokeErrorTip(
  code: StrokeErrorCode,
  context: StrokeErrorTipContext = {},
): string {
  const base = STROKE_ERROR_TIPS[code] ?? 'Try again — compare your stroke with the guide.';

  // For WRONG_ORDER, enrich with expected next stroke number
  if (code === 'WRONG_ORDER' && context.expectedNextNumber !== undefined) {
    const strokeLabel =
      context.strokeNumber !== undefined ? `Stroke ${context.strokeNumber}` : 'This stroke';
    const glyphSuffix = context.glyph ? ` in ${context.glyph}` : '';
    return `${strokeLabel} is out of order — draw stroke ${context.expectedNextNumber} next${glyphSuffix}.`;
  }

  // For other codes, optionally prefix with stroke number and append glyph
  let tip = base;
  if (context.strokeNumber !== undefined) {
    // Prefix with "Stroke N:" and lowercase the first letter of the base tip
    tip = `Stroke ${context.strokeNumber}: ${tip.charAt(0).toLowerCase()}${tip.slice(1)}`;
  }
  if (context.glyph) {
    tip = `${tip} (character ${context.glyph})`;
  }

  return tip;
}
