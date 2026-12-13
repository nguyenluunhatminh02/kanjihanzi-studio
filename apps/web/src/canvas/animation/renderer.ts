/**
 * Canvas renderer for progressive stroke-order animation (PRD section 16.7 Mode A).
 *
 * Draws reference centerlines stroke by stroke, clipped to the current
 * arc-length progress, and overlays a stroke-number badge. Pure drawing
 * logic: no timers, no React — the controller drives ticks and this module
 * only paints the current snapshot.
 */

import type { NormalizedPoint, ReferenceStroke } from "@kanjihanzi/shared";
import { locateProgress } from "./prepare";
import type { DirectionTrust, PreparedAnimationModel, PreparedStroke } from "./types";

/** Visual styling for the animation layer. */
export interface StrokeAnimationStyle {
  /** Color of strokes already fully drawn. */
  completedColor: string;
  /** Color of the stroke currently being drawn. */
  activeColor: string;
  /** Stroke width in CSS pixels at 1x device scale (before DPR scaling). */
  lineWidth: number;
  /** Opacity of strokes that are not yet active (kept faint while drawing). */
  upcomingOpacity: number;
  /** Badge background color. */
  badgeBackground: string;
  /** Badge text color. */
  badgeTextColor: string;
  /** Badge font size in CSS pixels. */
  badgeFontSize: number;
  /** Badge diameter in CSS pixels. */
  badgeSize: number;
  /** Line cap style for centerline ends. */
  lineCap: CanvasLineCap;
  /** Line join style for centerline corners. */
  lineJoin: CanvasLineJoin;
}

/** Default visual style (dark ink on light paper, readable on both themes). */
export const DEFAULT_ANIMATION_STYLE: StrokeAnimationStyle = {
  completedColor: "#1f2937",
  activeColor: "#2563eb",
  lineWidth: 10,
  upcomingOpacity: 0.18,
  badgeBackground: "#2563eb",
  badgeTextColor: "#ffffff",
  badgeFontSize: 14,
  badgeSize: 26,
  lineCap: "round",
  lineJoin: "round",
};

/** Options for a single render pass. */
export interface RenderStrokeAnimationOptions {
  ctx: CanvasRenderingContext2D;
  model: PreparedAnimationModel;
  /** Zero-based index of the stroke being drawn. */
  currentStrokeIndex: number;
  /** Arc-length progress of the current stroke in [0, 1]. */
  strokeProgress: number;
  /** Canvas size in CSS pixels (before device pixel ratio scaling). */
  width: number;
  height: number;
  /** Device pixel ratio used to scale line widths and badge metrics. */
  devicePixelRatio?: number;
  style?: Partial<StrokeAnimationStyle>;
  /** When true, render every stroke fully with no active highlight. */
  renderCompleted?: boolean;
}

/**
 * Resolves a normalized point to canvas pixel coordinates.
 * The 0..1 space maps onto the full drawing surface.
 */
export function toCanvasPoint(
  point: NormalizedPoint,
  width: number,
  height: number,
): { x: number; y: number } {
  return { x: point.x * width, y: point.y * height };
}

/**
 * Builds a Path2D for a stroke up to the given arc-length progress.
 * Progress 0 yields an empty path; progress 1 yields the full centerline.
 */
export function buildStrokePath(
  stroke: PreparedStroke,
  progress: number,
  width: number,
  height: number,
): Path2D {
  const path = new Path2D();
  const points = stroke.reference.centerline;
  if (points.length === 0) {
    return path;
  }

  const clamped = Math.min(1, Math.max(0, progress));
  if (clamped <= 0) {
    return path;
  }

  const first = points[0];
  if (!first) {
    return path;
  }
  const start = toCanvasPoint(first, width, height);
  path.moveTo(start.x, start.y);

  if (clamped >= 1 || points.length === 1) {
    for (let i = 1; i < points.length; i += 1) {
      const point = points[i];
      if (!point) continue;
      const canvasPoint = toCanvasPoint(point, width, height);
      path.lineTo(canvasPoint.x, canvasPoint.y);
    }
    return path;
  }

  const { segmentIndex, segmentFraction } = locateProgress(
    stroke.cumulativeLengths,
    stroke.totalLength,
    clamped,
  );

  for (let i = 1; i < segmentIndex && i < points.length; i += 1) {
    const point = points[i];
    if (!point) continue;
    const canvasPoint = toCanvasPoint(point, width, height);
    path.lineTo(canvasPoint.x, canvasPoint.y);
  }

  const segmentStart = points[segmentIndex - 1];
  const segmentEnd = points[segmentIndex];
  if (segmentStart && segmentEnd) {
    const a = toCanvasPoint(segmentStart, width, height);
    const b = toCanvasPoint(segmentEnd, width, height);
    path.lineTo(
      a.x + (b.x - a.x) * segmentFraction,
      a.y + (b.y - a.y) * segmentFraction,
    );
  }

  return path;
}

/**
 * Draws the stroke-number badge near the start anchor of a stroke (FR-017).
 * The badge is offset outward from the centerline start so it does not
 * cover the stroke itself.
 */
export function drawStrokeBadge(
  ctx: CanvasRenderingContext2D,
  stroke: ReferenceStroke,
  number: number,
  width: number,
  height: number,
  style: StrokeAnimationStyle,
  devicePixelRatio: number,
): void {
  const anchor = stroke.startAnchor ?? stroke.centerline[0];
  if (!anchor) {
    return;
  }
  const origin = toCanvasPoint(anchor, width, height);
  const size = style.badgeSize;
  const radius = size / 2;
  // Push the badge toward the nearest canvas edge so it stays visible.
  const offsetX = origin.x < width / 2 ? -radius - 6 : radius + 6;
  const offsetY = origin.y < height / 2 ? -radius - 6 : radius + 6;
  const cx = Math.min(width - radius, Math.max(radius, origin.x + offsetX));
  const cy = Math.min(height - radius, Math.max(radius, origin.y + offsetY));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = style.badgeBackground;
  ctx.fill();

  ctx.fillStyle = style.badgeTextColor;
  ctx.font = `600 ${style.badgeFontSize * devicePixelRatio}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(number), cx, cy + devicePixelRatio);
  ctx.restore();
}

/**
 * Paints one frame of the stroke animation.
 *
 * Completed strokes render fully in the completed color. The active stroke
 * renders up to strokeProgress in the active color. Upcoming strokes are
 * drawn faintly so the learner can anticipate the full shape without the
 * sequence being spoiled.
 */
export function renderStrokeAnimation(
  options: RenderStrokeAnimationOptions,
): void {
  const {
    ctx,
    model,
    currentStrokeIndex,
    strokeProgress,
    width,
    height,
    devicePixelRatio = 1,
    style: styleOverrides,
    renderCompleted = false,
  } = options;

  const style: StrokeAnimationStyle = { ...DEFAULT_ANIMATION_STYLE, ...styleOverrides };

  ctx.clearRect(0, 0, width, height);
  if (model.strokes.length === 0) {
    return;
  }

  ctx.save();
  ctx.lineWidth = style.lineWidth * devicePixelRatio;
  ctx.lineCap = style.lineCap;
  ctx.lineJoin = style.lineJoin;

  const activeIndex = renderCompleted ? model.strokes.length : currentStrokeIndex;

  for (let i = 0; i < model.strokes.length; i += 1) {
    const stroke = model.strokes[i];
    if (!stroke) continue;

    const path = buildStrokePath(
      stroke,
      i < activeIndex ? 1 : i === activeIndex ? strokeProgress : 0,
      width,
      height,
    );

    if (i < activeIndex) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = style.completedColor;
      ctx.stroke(path);
    } else if (i === activeIndex) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = style.activeColor;
      ctx.stroke(path);
    } else {
      // Faint preview of strokes still to come.
      ctx.globalAlpha = style.upcomingOpacity;
      ctx.strokeStyle = style.completedColor;
      ctx.stroke(path);
    }
  }

  ctx.restore();

  // Badge for the active (or last) stroke, unless fully static-completed.
  const badgeIndex = renderCompleted
    ? model.strokes.length - 1
    : Math.min(activeIndex, model.strokes.length - 1);
  const badgeStroke = model.strokes[badgeIndex];
  if (badgeStroke && !renderCompleted) {
    drawStrokeBadge(
      ctx,
      badgeStroke.reference,
      badgeStroke.number,
      width,
      height,
      style,
      devicePixelRatio,
    );
  } else if (badgeStroke && renderCompleted && model.strokes.length > 0) {
    // In reduced-motion/static mode still show the final stroke number so
    // the sequence remains inspectable without animation (FR-017).
    drawStrokeBadge(
      ctx,
      badgeStroke.reference,
      badgeStroke.number,
      width,
      height,
      style,
      devicePixelRatio,
    );
  }
}

/**
 * Returns the trust-aware stroke description for assistive technology.
 * Unverified direction data is explicitly labelled (FR-021).
 */
export function describeStrokeForAccessibility(
  stroke: PreparedStroke,
  directionTrust: DirectionTrust,
): string {
  const number = stroke.number;
  const trustLabel =
    directionTrust === "verified"
      ? "verified direction"
      : "direction data is approximate and not verified";
  return `Stroke ${number}: ${trustLabel}.`;
}
