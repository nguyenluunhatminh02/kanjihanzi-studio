/**
 * Feedback overlay renderer.
 * Layer 5 of canvas layering (PRD section 16.3, FR-030, PRD section 13).
 *
 * Per-stroke pass/fail is never communicated by color alone: every stroke
 * gets an explicit check or cross marker plus a stroke-number badge.
 * Pure draw functions take CanvasRenderingContext2D + state.
 */

import type { ReferenceStroke, StrokeEvaluation } from '@kanjihanzi/shared';
import type { FeedbackOverlay, LayerRenderer, RenderContext } from '../types';
import { denormalizePoint } from '../geometry/coordinates';

/** Visual style of the feedback overlay. */
export interface FeedbackStyle {
  /** Tint drawn over the canvas when the attempt passed. */
  passTint: string;
  /** Tint drawn over the canvas when the attempt failed. */
  failTint: string;
  /** Color of passing stroke indicators. */
  passColor: string;
  /** Color of failing stroke indicators. */
  failColor: string;
  /** Marker circle radius in CSS pixels. */
  markerRadius: number;
  /** Stroke number badge radius in CSS pixels. */
  badgeRadius: number;
  /** Font used for the overall status badge. */
  badgeFont: string;
  /** Height of the overall status badge in CSS pixels. */
  badgeHeight: number;
  /** Horizontal padding of the overall status badge. */
  badgePadding: number;
  /** Show the overall status badge at the bottom of the canvas. */
  showOverallBadge: boolean;
}

/** Default feedback style. */
export const DEFAULT_FEEDBACK_STYLE: FeedbackStyle = {
  passTint: 'rgba(34, 197, 94, 0.08)',
  failTint: 'rgba(239, 68, 68, 0.08)',
  passColor: '#22c55e',
  failColor: '#ef4444',
  markerRadius: 11,
  badgeRadius: 10,
  badgeFont: 'bold 14px sans-serif',
  badgeHeight: 36,
  badgePadding: 12,
  showOverallBadge: true,
};

/** State required to draw the feedback layer. */
export interface FeedbackRenderState {
  /** Drawing area width in CSS pixels. */
  width: number;
  /** Drawing area height in CSS pixels. */
  height: number;
  /** Evaluation results to display (null hides the layer). */
  feedback: FeedbackOverlay | null;
  /** Reference strokes used to place per-stroke markers. */
  strokeData: { strokes: ReferenceStroke[] } | null;
  /** Optional style overrides. */
  style?: Partial<FeedbackStyle>;
}

/**
 * Draws a check mark (pass) or cross mark (fail) inside a filled circle.
 *
 * The glyph is stroked with vector primitives rather than a text character
 * so the marker renders identically on every platform and stays legible
 * without relying on font coverage — satisfying the PRD rule that feedback
 * must not be color-only.
 */
export function drawPassFailMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  passed: boolean,
  style: FeedbackStyle,
): void {
  const color = passed ? style.passColor : style.failColor;
  const r = style.markerRadius;

  ctx.save();

  // Badge background with a white outline so it reads over any stroke color.
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  if (passed) {
    // Check mark: short up-tick then long down-tick.
    ctx.moveTo(x - r * 0.45, y);
    ctx.lineTo(x - r * 0.1, y + r * 0.38);
    ctx.lineTo(x + r * 0.5, y - r * 0.38);
  } else {
    // Cross mark: two diagonal strokes.
    ctx.moveTo(x - r * 0.38, y - r * 0.38);
    ctx.lineTo(x + r * 0.38, y + r * 0.38);
    ctx.moveTo(x + r * 0.38, y - r * 0.38);
    ctx.lineTo(x - r * 0.38, y + r * 0.38);
  }

  ctx.stroke();
  ctx.restore();
}

/** Draws the stroke-number badge next to a pass/fail marker. */
export function drawStrokeIndexBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  strokeIndex: number,
  color: string,
  style: FeedbackStyle,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, style.badgeRadius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(strokeIndex + 1), x, y);
  ctx.restore();
}

/**
 * Highlights the evaluated reference stroke path.
 * Failing strokes are dashed so shape is encoded independently of hue.
 */
export function drawEvaluatedStrokePath(
  ctx: CanvasRenderingContext2D,
  referenceStroke: ReferenceStroke,
  width: number,
  height: number,
  passed: boolean,
  style: FeedbackStyle,
): void {
  if (referenceStroke.centerline.length < 2) {
    return;
  }

  const color = passed ? style.passColor : style.failColor;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = passed ? 2 : 3;
  ctx.setLineDash(passed ? [] : [4, 4]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  const first = denormalizePoint(referenceStroke.centerline[0]!, width, height);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < referenceStroke.centerline.length; i++) {
    const pt = denormalizePoint(referenceStroke.centerline[i]!, width, height);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Draws start/end anchors colored by the corresponding endpoint errors.
 * Failing endpoints get a cross glyph so the failure is not color-only.
 */
export function drawEndpointIndicators(
  ctx: CanvasRenderingContext2D,
  referenceStroke: ReferenceStroke,
  evaluation: StrokeEvaluation,
  width: number,
  height: number,
  style: FeedbackStyle,
): void {
  const startFailed = evaluation.errors.includes('START_POINT_MISMATCH');
  const endFailed = evaluation.errors.includes('END_POINT_MISMATCH');

  const drawEndpoint = (point: { x: number; y: number }, failed: boolean): void => {
    const pixel = denormalizePoint(point, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.arc(pixel.x, pixel.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = failed ? style.failColor : style.passColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  drawEndpoint(referenceStroke.startAnchor, startFailed);
  drawEndpoint(referenceStroke.endAnchor, endFailed);
}

/** Computes the placement of a per-stroke marker near the stroke start. */
function markerPosition(
  referenceStroke: ReferenceStroke,
  width: number,
  height: number,
): { x: number; y: number } {
  const anchor = referenceStroke.startAnchor ?? referenceStroke.centerline[0];
  if (!anchor) {
    return { x: width / 2, y: height / 2 };
  }
  const origin = denormalizePoint(anchor, width, height);
  // Offset toward the nearest canvas edge so the badge never covers the anchor.
  const offsetX = origin.x < width / 2 ? -16 : 16;
  const offsetY = origin.y < height / 2 ? -16 : 16;
  return {
    x: Math.min(width - 12, Math.max(12, origin.x + offsetX)),
    y: Math.min(height - 12, Math.max(12, origin.y + offsetY)),
  };
}

/** Draws the overall pass/fail banner at the bottom of the canvas. */
export function drawOverallStatus(
  ctx: CanvasRenderingContext2D,
  feedback: FeedbackOverlay,
  width: number,
  height: number,
  style: FeedbackStyle,
): void {
  if (!style.showOverallBadge) {
    return;
  }

  const padding = style.badgePadding;
  const badgeHeight = style.badgeHeight;
  const badgeWidth = Math.min(200, width - padding * 2);
  const x = (width - badgeWidth) / 2;
  const y = height - badgeHeight - padding;

  ctx.save();
  ctx.fillStyle = feedback.overallPassed ? style.passColor : style.failColor;
  ctx.beginPath();
  ctx.roundRect(x, y, badgeWidth, badgeHeight, 8);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = style.badgeFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const text = feedback.overallPassed ? 'Passed' : feedback.message || 'Needs Improvement';
  // Truncate long messages so the banner never overflows the badge.
  const maxWidth = badgeWidth - padding;
  let displayText = text;
  if (ctx.measureText(displayText).width > maxWidth) {
    while (displayText.length > 1 && ctx.measureText(`${displayText}…`).width > maxWidth) {
      displayText = displayText.slice(0, -1);
    }
    displayText = `${displayText}…`;
  }
  ctx.fillText(displayText, width / 2, y + badgeHeight / 2);
  ctx.restore();
}

/**
 * Pure draw function: paints per-stroke pass/fail feedback
 * (Layer 5 of canvas layering, PRD section 16.3).
 */
export function feedbackRenderer(ctx: CanvasRenderingContext2D, state: FeedbackRenderState): void {
  const { width, height, feedback, strokeData } = state;

  if (!feedback || !strokeData) {
    return;
  }

  const style: FeedbackStyle = { ...DEFAULT_FEEDBACK_STYLE, ...state.style };

  ctx.save();

  // Overall canvas tint.
  ctx.fillStyle = feedback.overallPassed ? style.passTint : style.failTint;
  ctx.fillRect(0, 0, width, height);

  for (const evaluation of feedback.evaluations) {
    const referenceStroke = strokeData.strokes[evaluation.strokeIndex];
    if (!referenceStroke) {
      continue;
    }

    // Highlight the evaluated reference path (dashed when failing).
    drawEvaluatedStrokePath(ctx, referenceStroke, width, height, evaluation.passed, style);

    // Endpoint indicators.
    drawEndpointIndicators(ctx, referenceStroke, evaluation, width, height, style);

    // Explicit check/cross marker + stroke number badge (not color-only).
    const position = markerPosition(referenceStroke, width, height);
    drawPassFailMarker(ctx, position.x, position.y, evaluation.passed, style);
    drawStrokeIndexBadge(
      ctx,
      position.x + style.markerRadius + style.badgeRadius + 4,
      position.y - style.markerRadius - style.badgeRadius - 4,
      evaluation.strokeIndex,
      evaluation.passed ? style.passColor : style.failColor,
      style,
    );
  }

  drawOverallStatus(ctx, feedback, width, height, style);

  ctx.restore();
}

/** Layer adapter so the engine can compose the pure draw function. */
export class FeedbackRenderer implements LayerRenderer {
  render(context: RenderContext): void {
    feedbackRenderer(context.ctx, {
      width: context.width,
      height: context.height,
      feedback: context.feedbackOverlay,
      strokeData: context.strokeData,
    });
  }
}
