/**
 * Grid layer renderer.
 * Layer 1 of canvas layering (PRD section 16.3).
 */

import type { LayerRenderer, RenderContext } from '../types';

/** Visual style of the practice grid (PRD wireframe 10.5). */
export interface GridStyle {
  /** Fill color of the square drawing area. */
  background: string;
  /** Outer border color. */
  borderColor: string;
  /** Outer border width in CSS pixels. */
  borderWidth: number;
  /** Center cross guideline color. */
  centerLineColor: string;
  /** Diagonal guideline color. */
  diagonalColor: string;
  /** Dash pattern of the center cross. */
  centerDash: number[];
  /** Dash pattern of the diagonals. */
  diagonalDash: number[];
}

/** Default grid style: light paper with faint but visible guidelines. */
export const DEFAULT_GRID_STYLE: GridStyle = {
  background: '#ffffff',
  borderColor: '#d1d5db',
  borderWidth: 1,
  centerLineColor: '#d1d5db',
  diagonalColor: '#e5e7eb',
  centerDash: [6, 6],
  diagonalDash: [3, 6],
};

/** Input to the pure grid draw function. */
export interface GridRenderState {
  /** Drawing area width in CSS pixels. */
  width: number;
  /** Drawing area height in CSS pixels. */
  height: number;
  /** Optional style overrides. */
  style?: Partial<GridStyle>;
}

/**
 * Pure draw function: paints the square background and guidelines
 * (Layer 1 of canvas layering, PRD section 16.3).
 */
export function gridRenderer(ctx: CanvasRenderingContext2D, state: GridRenderState): void {
  const { width, height } = state;
  const style: GridStyle = { ...DEFAULT_GRID_STYLE, ...state.style };

  ctx.save();
  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, width, height);

  // Outer border
  ctx.strokeStyle = style.borderColor;
  ctx.lineWidth = style.borderWidth;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  // Center cross guidelines (dashed)
  ctx.setLineDash(style.centerDash);
  ctx.strokeStyle = style.centerLineColor;
  ctx.lineWidth = 1;

  // Vertical center line
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();

  // Horizontal center line
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  // Diagonal guidelines (for character composition)
  ctx.setLineDash(style.diagonalDash);
  ctx.strokeStyle = style.diagonalColor;

  // Top-left to bottom-right
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, height);
  ctx.stroke();

  // Top-right to bottom-left
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(0, height);
  ctx.stroke();

  // Reset dash so later layers are unaffected
  ctx.setLineDash([]);
  ctx.restore();
}

/** Grid renderer draws the square background and guidelines. */
export class GridRenderer implements LayerRenderer {
  render(context: RenderContext): void {
    gridRenderer(context.ctx, {
      width: context.width,
      height: context.height,
    });
  }
}
