/**
 * User stroke renderer.
 * Layers 3 (completed) and 4 (active) of canvas layering (PRD section 16.3).
 *
 * Pure draw functions take CanvasRenderingContext2D + state; high-frequency
 * pointer data stays inside the engine and never triggers React renders
 * (PRD section 15.4).
 */

import type { UserStroke } from '@kanjihanzi/shared';
import type { LayerRenderer, RenderContext } from '../types';
import { denormalizePoint } from '../geometry/coordinates';

/** Visual style of user-drawn strokes. */
export interface UserStrokeStyle {
  /** Color of completed strokes. */
  completedColor: string;
  /** Color of the stroke currently being drawn. */
  activeColor: string;
  /** Line width in CSS pixels. */
  lineWidth: number;
  /**
   * Soft casing drawn under completed strokes so ink stays legible over
   * the grid and the faint reference glyph.
   */
  casingColor: string;
}

/** Default user stroke style (dark ink, blue while drawing). */
export const DEFAULT_USER_STROKE_STYLE: UserStrokeStyle = {
  completedColor: '#1f2937',
  activeColor: '#2563eb',
  lineWidth: 3,
  casingColor: 'rgba(255, 255, 255, 0.75)',
};

/** State required to draw the user stroke layers. */
export interface UserStrokeRenderState {
  /** Drawing area width in CSS pixels. */
  width: number;
  /** Drawing area height in CSS pixels. */
  height: number;
  /** Previously completed strokes (Layer 3). */
  completedStrokes: readonly UserStroke[];
  /** Stroke currently under the pointer (Layer 4), if any. */
  activeStroke?: UserStroke | null;
  /** Optional style overrides. */
  style?: Partial<UserStrokeStyle>;
}

/**
 * Builds the path for a user stroke (smooth quadratic curves through
 * segment midpoints). Shared between the casing pass and the ink pass so
 * both layers follow the same geometry.
 */
function buildStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: UserStroke,
  width: number,
  height: number,
): boolean {
  const points = stroke.points;
  if (points.length === 0) {
    return false;
  }

  if (points.length === 1) {
    const pt = denormalizePoint({ x: points[0]!.x, y: points[0]!.y }, width, height);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    return true;
  }

  ctx.beginPath();
  const first = denormalizePoint({ x: points[0]!.x, y: points[0]!.y }, width, height);
  ctx.moveTo(first.x, first.y);

  if (points.length === 2) {
    const second = denormalizePoint({ x: points[1]!.x, y: points[1]!.y }, width, height);
    ctx.lineTo(second.x, second.y);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const current = denormalizePoint({ x: points[i]!.x, y: points[i]!.y }, width, height);
      const next = denormalizePoint({ x: points[i + 1]!.x, y: points[i + 1]!.y }, width, height);
      const midX = (current.x + next.x) / 2;
      const midY = (current.y + next.y) / 2;
      ctx.quadraticCurveTo(current.x, current.y, midX, midY);
    }

    const last = denormalizePoint(
      { x: points[points.length - 1]!.x, y: points[points.length - 1]!.y },
      width,
      height,
    );
    ctx.lineTo(last.x, last.y);
  }
  return true;
}

/**
 * Draws a single user stroke as a smooth path through its samples.
 * A single-sample stroke renders as a dot (a tap with no movement).
 *
 * When `casingColor` is provided, a wider translucent pass is drawn under
 * the ink so the stroke stays legible over the grid and the faint
 * reference glyph.
 */
export function drawUserStroke(
  ctx: CanvasRenderingContext2D,
  stroke: UserStroke,
  width: number,
  height: number,
  style: { color: string; lineWidth: number; casingColor?: string },
): void {
  if (stroke.points.length === 0) {
    return;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = style.lineWidth;

  // Casing pass — wider, translucent, drawn first so ink sits on top.
  if (style.casingColor && stroke.points.length > 1) {
    ctx.strokeStyle = style.casingColor;
    ctx.lineWidth = style.lineWidth + 3;
    if (buildStrokePath(ctx, stroke, width, height)) {
      ctx.stroke();
    }
    ctx.lineWidth = style.lineWidth;
  }

  // Ink pass.
  ctx.strokeStyle = style.color;
  ctx.fillStyle = style.color;
  if (buildStrokePath(ctx, stroke, width, height)) {
    if (stroke.points.length === 1) {
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Pure draw function: paints completed user strokes (Layer 3) and the
 * active pointer path (Layer 4).
 */
export function userStrokeRenderer(
  ctx: CanvasRenderingContext2D,
  state: UserStrokeRenderState,
): void {
  const { width, height, completedStrokes, activeStroke } = state;
  const style: UserStrokeStyle = { ...DEFAULT_USER_STROKE_STYLE, ...state.style };

  ctx.save();

  // Layer 3: Completed user strokes (with casing so ink reads over the grid).
  for (const stroke of completedStrokes) {
    drawUserStroke(ctx, stroke, width, height, {
      color: style.completedColor,
      lineWidth: style.lineWidth,
      casingColor: style.casingColor,
    });
  }

  // Layer 4: Active stroke (current pointer path) — no casing, keeps it crisp.
  if (activeStroke && activeStroke.points.length > 0) {
    drawUserStroke(ctx, activeStroke, width, height, {
      color: style.activeColor,
      lineWidth: style.lineWidth,
    });
  }

  ctx.restore();
}

/** Layer adapter so the engine can compose the pure draw function. */
export class UserStrokeRenderer implements LayerRenderer {
  render(context: RenderContext): void {
    userStrokeRenderer(context.ctx, {
      width: context.width,
      height: context.height,
      completedStrokes: context.state.completedStrokes,
      activeStroke: context.state.activeStroke,
    });
  }
}
