/**
 * Reference stroke renderer.
 * Layer 2 companion of the canvas layering (PRD section 16.3).
 *
 * Highlights stroke k of the reference sequence and labels every stroke
 * with its number (FR-017). Pure draw functions take
 * CanvasRenderingContext2D + state; no DOM, timers or React.
 */

import type { NormalizedPoint, ReferenceStroke } from '@kanjihanzi/shared';
import type { LayerRenderer, RenderContext } from '../types';
import { denormalizePoint } from '../geometry/coordinates';

/** Visual style of the reference stroke layer. */
export interface ReferenceStrokeStyle {
  /** Color of the highlighted stroke. */
  highlightColor: string;
  /** Color of non-highlighted strokes. */
  normalColor: string;
  /** Line width of the highlighted stroke in CSS pixels. */
  highlightLineWidth: number;
  /** Line width of non-highlighted strokes in CSS pixels. */
  normalLineWidth: number;
  /** Whether to draw stroke-number badges. */
  showNumbers: boolean;
  /** Badge background color. */
  badgeBackground: string;
  /** Badge background color of the highlighted stroke. */
  badgeHighlightBackground: string;
  /** Badge text color. */
  badgeTextColor: string;
  /** Badge font size in CSS pixels. */
  badgeFontSize: number;
  /** Badge diameter in CSS pixels. */
  badgeSize: number;
  /** Start anchor color of the highlighted stroke. */
  startColor: string;
  /** End anchor color of the highlighted stroke. */
  endColor: string;
  /** Anchor radius in CSS pixels. */
  anchorRadius: number;
  /** Opacity of non-highlighted reference strokes (faint context). */
  normalOpacity: number;
  /** Extra line width of the soft halo behind the highlighted stroke. */
  highlightHaloWidth: number;
  /** Opacity of the highlight halo. */
  highlightHaloOpacity: number;
  /** Opacity of non-highlighted stroke-number badges (subtle context). */
  normalBadgeOpacity: number;
}

/** Default reference stroke style. */
export const DEFAULT_REFERENCE_STYLE: ReferenceStrokeStyle = {
  highlightColor: '#2563eb',
  normalColor: '#9ca3af',
  highlightLineWidth: 4,
  normalLineWidth: 2,
  showNumbers: true,
  badgeBackground: '#6b7280',
  badgeHighlightBackground: '#2563eb',
  badgeTextColor: '#ffffff',
  badgeFontSize: 14,
  badgeSize: 26,
  startColor: '#22c55e',
  endColor: '#ef4444',
  anchorRadius: 6,
  normalOpacity: 0.55,
  highlightHaloWidth: 10,
  highlightHaloOpacity: 0.2,
  normalBadgeOpacity: 0.7,
};

/** State required to draw the reference stroke layer. */
export interface ReferenceStrokeRenderState {
  /** Drawing area width in CSS pixels. */
  width: number;
  /** Drawing area height in CSS pixels. */
  height: number;
  /** Reference strokes in expected writing order. */
  strokes: readonly ReferenceStroke[];
  /** Zero-based index of the stroke to highlight, or null for none. */
  highlightIndex?: number | null;
  /** Optional style overrides. */
  style?: Partial<ReferenceStrokeStyle>;
}

/**
 * Draws a single reference stroke centerline.
 * No-op when the stroke has fewer than two points (FR-020).
 */
export function drawReferenceStrokeCenterline(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  width: number,
  height: number,
  options: {
    color: string;
    lineWidth: number;
    opacity?: number;
  },
): void {
  if (stroke.centerline.length < 2) {
    return;
  }

  ctx.save();
  if (options.opacity !== undefined) {
    ctx.globalAlpha = options.opacity;
  }
  ctx.strokeStyle = options.color;
  ctx.lineWidth = options.lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  const first = denormalizePoint(stroke.centerline[0]!, width, height);
  ctx.moveTo(first.x, first.y);

  for (let i = 1; i < stroke.centerline.length; i++) {
    const pt = denormalizePoint(stroke.centerline[i]!, width, height);
    ctx.lineTo(pt.x, pt.y);
  }

  ctx.stroke();
  ctx.restore();
}

/**
 * Draws start and end anchor indicators for a reference stroke.
 * Green start, red end — paired with the stroke-number badge so the
 * direction is readable without relying on hue alone.
 */
export function drawStrokeAnchors(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  width: number,
  height: number,
  options: {
    startColor: string;
    endColor: string;
    radius?: number;
  },
): void {
  const radius = options.radius ?? 5;

  const start = denormalizePoint(stroke.startAnchor, width, height);
  ctx.save();
  ctx.fillStyle = options.startColor;
  ctx.beginPath();
  ctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
  ctx.fill();
  // White ring keeps the anchor readable over the highlighted stroke.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const end = denormalizePoint(stroke.endAnchor, width, height);
  ctx.fillStyle = options.endColor;
  ctx.beginPath();
  ctx.arc(end.x, end.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a stroke-number badge near the start anchor.
 * The badge is offset toward the nearest canvas edge so it never
 * covers the stroke itself.
 */
export function drawStrokeNumberBadge(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  strokeNumber: number,
  width: number,
  height: number,
  options: {
    background: string;
    textColor: string;
    fontSize: number;
    size: number;
    /** Opacity of the badge (subtle for non-current strokes). */
    opacity?: number;
    /** Draw a white ring so the badge reads over any stroke color. */
    ring?: boolean;
  },
): void {
  const anchor = stroke.startAnchor ?? stroke.centerline[0];
  if (!anchor) {
    return;
  }

  const origin = denormalizePoint(anchor, width, height);
  const radius = options.size / 2;

  const offsetX = origin.x < width / 2 ? -radius - 8 : radius + 8;
  const offsetY = origin.y < height / 2 ? -radius - 8 : radius + 8;

  const cx = Math.min(width - radius, Math.max(radius, origin.x + offsetX));
  const cy = Math.min(height - radius, Math.max(radius, origin.y + offsetY));

  ctx.save();
  if (options.opacity !== undefined) {
    ctx.globalAlpha = options.opacity;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = options.background;
  ctx.fill();
  if (options.ring) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = options.textColor;
  ctx.font = `bold ${options.fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(strokeNumber), cx, cy);
  ctx.restore();
}

/**
 * Pure draw function: paints every reference stroke, highlights stroke k
 * and labels each stroke with its number (FR-017).
 */
export function referenceStrokeRenderer(
  ctx: CanvasRenderingContext2D,
  state: ReferenceStrokeRenderState,
): void {
  const { width, height, strokes, highlightIndex = null } = state;

  if (strokes.length === 0) {
    return;
  }

  const style: ReferenceStrokeStyle = {
    ...DEFAULT_REFERENCE_STYLE,
    ...state.style,
  };

  ctx.save();

  for (const stroke of strokes) {
    const isHighlighted = highlightIndex !== null && stroke.index === highlightIndex;

    // Soft halo behind the active stroke so it is unmistakably the current one.
    if (isHighlighted && style.highlightHaloWidth > 0) {
      drawReferenceStrokeCenterline(ctx, stroke, width, height, {
        color: style.highlightColor,
        lineWidth: style.highlightLineWidth + style.highlightHaloWidth,
        opacity: style.highlightHaloOpacity,
      });
    }

    drawReferenceStrokeCenterline(ctx, stroke, width, height, {
      color: isHighlighted ? style.highlightColor : style.normalColor,
      lineWidth: isHighlighted ? style.highlightLineWidth : style.normalLineWidth,
      opacity: isHighlighted ? 1 : style.normalOpacity,
    });

    // Anchors only on the highlighted stroke so the layer stays readable.
    if (isHighlighted) {
      drawStrokeAnchors(ctx, stroke, width, height, {
        startColor: style.startColor,
        endColor: style.endColor,
        radius: style.anchorRadius,
      });
    }

    if (style.showNumbers) {
      drawStrokeNumberBadge(ctx, stroke, stroke.index + 1, width, height, {
        background: isHighlighted ? style.badgeHighlightBackground : style.badgeBackground,
        textColor: style.badgeTextColor,
        fontSize: style.badgeFontSize,
        size: style.badgeSize,
        opacity: isHighlighted ? 1 : style.normalBadgeOpacity,
        ring: isHighlighted,
      });
    }
  }

  ctx.restore();
}

/** Layer adapter so the engine can compose the pure draw function. */
export class ReferenceStrokeRenderer implements LayerRenderer {
  render(context: RenderContext): void {
    const { ctx, width, height, strokeData, state, mode, highlightStrokeIndex } = context;

    // Priority: explicit trace highlight > animation active stroke > none.
    let highlightIndex: number | null = null;
    if (highlightStrokeIndex !== undefined && highlightStrokeIndex !== null) {
      highlightIndex = highlightStrokeIndex;
    } else if (mode === 'ANIMATION') {
      highlightIndex = state.animation.currentStrokeIndex;
    }

    // Only paint when we have a highlight target (guided trace or animation).
    // Without one, CharacterRenderer already draws the faint guide — painting
    // again here would double-draw the reference layer.
    if (highlightIndex === null) {
      return;
    }

    referenceStrokeRenderer(ctx, {
      width,
      height,
      strokes: strokeData?.strokes ?? [],
      highlightIndex,
    });
  }
}
