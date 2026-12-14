/**
 * Reference character renderer.
 * Layer 2 of canvas layering (PRD section 16.3).
 *
 * Draws the faint reference glyph from stroke outlines when the asset
 * provides them, otherwise falls back to stroking each centerline.
 * Pure draw functions take CanvasRenderingContext2D + state (no DOM,
 * no timers, no React).
 */

import type { CharacterStrokeData, ReferenceStroke } from '@kanjihanzi/shared';
import type { CanvasMode, LayerRenderer, RenderContext } from '../types';
import { denormalizePoint } from '../geometry/coordinates';

/** Visual style of the faint reference glyph. */
export interface CharacterStyle {
  /** Stroke color used outside animation mode. */
  guideColor: string;
  /** Stroke color used while animating. */
  animationColor: string;
  /** Line width of the centerline guide in CSS pixels. */
  lineWidth: number;
  /** Line width of the animated stroke in CSS pixels. */
  animationLineWidth: number;
  /** Fill color of outline glyphs (stroke used instead when hollow). */
  outlineFill: string;
  /** Opacity in TRACE mode. */
  traceOpacity: number;
  /** Opacity in FREEHAND mode with guide visible. */
  freehandOpacity: number;
  /** Opacity in ANIMATION mode. */
  animationOpacity: number;
  /** Start anchor color (animation mode). */
  startColor: string;
  /** End anchor color (animation mode). */
  endColor: string;
  /** Anchor radius in CSS pixels (animation mode). */
  anchorRadius: number;
}

/** Default reference character style. */
export const DEFAULT_CHARACTER_STYLE: CharacterStyle = {
  guideColor: '#9ca3af',
  animationColor: '#3b82f6',
  lineWidth: 2,
  animationLineWidth: 3,
  outlineFill: '#9ca3af',
  traceOpacity: 0.25,
  freehandOpacity: 0.15,
  animationOpacity: 0.85,
  startColor: '#22c55e',
  endColor: '#ef4444',
  anchorRadius: 5,
};

/** State required to draw the reference character layer. */
export interface CharacterRenderState {
  /** Drawing area width in CSS pixels. */
  width: number;
  /** Drawing area height in CSS pixels. */
  height: number;
  /** Reference stroke asset, or null when not loaded. */
  strokeData: CharacterStrokeData | null;
  /** Current writing mode. */
  mode: CanvasMode;
  /** Whether the faint guide should be visible. */
  showGuide: boolean;
  /** Animation playback state (only meaningful in ANIMATION mode). */
  animation?: {
    /** Zero-based index of the stroke currently animating. */
    currentStrokeIndex: number;
    /** Progress of the current stroke in [0, 1]. */
    progress: number;
  };
  /** Optional style overrides. */
  style?: Partial<CharacterStyle>;
}

/**
 * Builds a Path2D for a reference stroke outline.
 *
 * Outline paths are authored in the asset's declared coordinate system
 * (CharacterStrokeData.coordinateSystem), so the path is transformed from
 * source coordinates into normalized 0..1 space before being scaled to
 * canvas pixels.
 */
export function buildOutlinePath(
  stroke: ReferenceStroke,
  coordinateSystem: { width: number; height: number },
): Path2D | null {
  const source = stroke.outlinePath?.trim();
  if (!source) {
    return null;
  }
  if (coordinateSystem.width <= 0 || coordinateSystem.height <= 0) {
    return null;
  }

  try {
    return new Path2D(source);
  } catch {
    // Malformed path data must never break rendering (FR-020).
    return null;
  }
}

/**
 * Resolves the transform that maps an asset's coordinate system onto the
 * canvas while keeping the glyph centered: uniform scale + centering offset.
 * Returns null when either dimension is non-positive (FR-020).
 */
export function resolveGlyphTransform(
  width: number,
  height: number,
  coordinateSystem: { width: number; height: number },
): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } | null {
  if (
    width <= 0 ||
    height <= 0 ||
    coordinateSystem.width <= 0 ||
    coordinateSystem.height <= 0
  ) {
    return null;
  }

  // Uniform scale keeps the glyph's proportions; offsets center it when the
  // asset aspect ratio differs from the (square) canvas.
  const scale = Math.min(width / coordinateSystem.width, height / coordinateSystem.height);
  return {
    scaleX: scale,
    scaleY: scale,
    offsetX: (width - coordinateSystem.width * scale) / 2,
    offsetY: (height - coordinateSystem.height * scale) / 2,
  };
}

/** Draws a single reference stroke as a faint outline or centerline. */
export function drawReferenceGlyphStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  state: CharacterRenderState,
  style: CharacterStyle,
): void {
  const { width, height, strokeData, mode } = state;
  const isAnimating = mode === 'ANIMATION';
  const color = isAnimating ? style.animationColor : style.guideColor;
  const lineWidth = isAnimating ? style.animationLineWidth : style.lineWidth;

  // Prefer the outline asset when present; fall back to the centerline.
  const outlinePath = strokeData ? buildOutlinePath(stroke, strokeData.coordinateSystem) : null;

  if (outlinePath && strokeData) {
    const transform = resolveGlyphTransform(width, height, strokeData.coordinateSystem);
    if (transform) {
      ctx.save();
      ctx.transform(
        transform.scaleX,
        0,
        0,
        transform.scaleY,
        transform.offsetX,
        transform.offsetY,
      );
      ctx.fillStyle = color;
      ctx.fill(outlinePath);
      ctx.restore();
      return;
    }
  }

  if (stroke.centerline.length < 2) {
    return;
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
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
}

/** Draws a centerline clipped to an arc-length progress in [0, 1]. */
export function drawPartialCenterline(
  ctx: CanvasRenderingContext2D,
  centerline: { x: number; y: number }[],
  width: number,
  height: number,
  progress: number,
  color: string,
  lineWidth: number,
): void {
  if (centerline.length < 2 || progress <= 0) {
    return;
  }

  const totalPoints = centerline.length;
  const pointsToDraw = Math.min(totalPoints, Math.max(2, Math.ceil(totalPoints * progress)));

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  const first = denormalizePoint(centerline[0]!, width, height);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pointsToDraw; i++) {
    const pt = denormalizePoint(centerline[i]!, width, height);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Leading edge marker while the stroke is still being drawn.
  if (pointsToDraw < totalPoints) {
    const tip = denormalizePoint(centerline[pointsToDraw - 1]!, width, height);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, lineWidth, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws start/end anchors and the stroke number (animation mode). */
export function drawAnimationMarkers(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  width: number,
  height: number,
  style: CharacterStyle,
): void {
  const start = denormalizePoint(stroke.startAnchor, width, height);
  const end = denormalizePoint(stroke.endAnchor, width, height);

  ctx.fillStyle = style.startColor;
  ctx.beginPath();
  ctx.arc(start.x, start.y, style.anchorRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = style.endColor;
  ctx.beginPath();
  ctx.arc(end.x, end.y, style.anchorRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(stroke.index + 1), start.x + 12, start.y - 12);
}

/** Resolves the layer opacity for the current writing mode. */
export function resolveGuideOpacity(mode: CanvasMode, style: CharacterStyle): number {
  if (mode === 'ANIMATION') {
    return style.animationOpacity;
  }
  if (mode === 'TRACE') {
    return style.traceOpacity;
  }
  return style.freehandOpacity;
}

/**
 * Pure draw function: paints the faint reference character
 * (Layer 2 of canvas layering, PRD section 16.3).
 */
export function characterRenderer(
  ctx: CanvasRenderingContext2D,
  state: CharacterRenderState,
): void {
  const { width, height, strokeData, mode, showGuide } = state;

  if (!strokeData || strokeData.strokes.length === 0) {
    return;
  }

  // FREEHAND without guide hides the reference entirely (PRD 16.7 Mode C).
  if (mode === 'FREEHAND' && !showGuide) {
    return;
  }

  const style: CharacterStyle = { ...DEFAULT_CHARACTER_STYLE, ...state.style };

  ctx.save();
  ctx.globalAlpha = resolveGuideOpacity(mode, style);

  const animation = state.animation;

  for (const stroke of strokeData.strokes) {
    // During animation, only reveal strokes up to the current index.
    if (mode === 'ANIMATION' && animation) {
      if (stroke.index > animation.currentStrokeIndex) {
        continue;
      }
      if (stroke.index === animation.currentStrokeIndex && animation.progress < 1) {
        drawPartialCenterline(
          ctx,
          stroke.centerline,
          width,
          height,
          animation.progress,
          style.animationColor,
          style.animationLineWidth,
        );
        drawAnimationMarkers(ctx, stroke, width, height, style);
        continue;
      }
    }

    drawReferenceGlyphStroke(ctx, stroke, state, style);

    if (mode === 'ANIMATION') {
      drawAnimationMarkers(ctx, stroke, width, height, style);
    }
  }

  ctx.restore();
}

/** Layer adapter so the engine can compose the pure draw function. */
export class CharacterRenderer implements LayerRenderer {
  render(context: RenderContext): void {
    characterRenderer(context.ctx, {
      width: context.width,
      height: context.height,
      strokeData: context.strokeData,
      mode: context.mode,
      showGuide: context.showGuide,
      animation: {
        currentStrokeIndex: context.state.animation.currentStrokeIndex,
        progress: context.state.animation.progress,
      },
    });
  }
}
