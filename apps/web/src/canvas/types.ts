/**
 * Canvas engine types extending shared domain types.
 * PRD section 16.
 */

import type {
  CharacterStrokeData,
  NormalizedPoint,
  PointerSample,
  ReferenceStroke,
  StrokeEvaluation,
  UserStroke,
} from '@kanjihanzi/shared';

/** Writing modes supported by the canvas engine (PRD section 16.7). */
export type CanvasMode = 'ANIMATION' | 'TRACE' | 'FREEHAND';

/** Feedback overlay data for rendering evaluation results. */
export interface FeedbackOverlay {
  /** Stroke evaluations to display. */
  evaluations: StrokeEvaluation[];
  /** Overall pass/fail status. */
  overallPassed: boolean;
  /** Optional message to display. */
  message?: string;
}

/** Props for the WritingCanvas component. */
export interface WritingCanvasProps {
  /** Reference stroke data for the character being practiced. */
  strokeData: CharacterStrokeData | null;
  /** Current writing mode. */
  mode: CanvasMode;
  /** Whether to show the reference guide (faint outline). */
  showGuide: boolean;
  /** Feedback overlay data for displaying evaluation results. */
  feedbackOverlay?: FeedbackOverlay | null;
  /** Callback when user strokes change (stroke completed, undone, cleared). */
  onStrokesChange?: (strokes: UserStroke[]) => void;
  /**
   * Zero-based index of the reference stroke to highlight in guided trace
   * mode (null/undefined = no explicit highlight; ANIMATION falls back to
   * the playing stroke index).
   */
  highlightStrokeIndex?: number | null;
  /** Optional CSS class name. */
  className?: string;
  /** Whether the canvas is disabled (e.g., during animation playback). */
  disabled?: boolean;
}

/** Internal canvas state managed by refs (not React state). */
export interface CanvasState {
  /** Completed user strokes. */
  completedStrokes: UserStroke[];
  /** Currently active stroke being drawn. */
  activeStroke: UserStroke | null;
  /** Whether pointer is currently down. */
  isDrawing: boolean;
  /** Canvas dimensions in CSS pixels. */
  width: number;
  height: number;
  /** Device pixel ratio for crisp rendering. */
  dpr: number;
  /** Current animation frame ID. */
  animationFrameId: number | null;
  /** Animation state for ANIMATION mode. */
  animation: {
    isPlaying: boolean;
    currentStrokeIndex: number;
    progress: number; // 0..1 within current stroke
    speed: number; // multiplier
  };
}

/** Rendering context passed to layer renderers. */
export interface RenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  state: CanvasState;
  strokeData: CharacterStrokeData | null;
  mode: CanvasMode;
  showGuide: boolean;
  feedbackOverlay: FeedbackOverlay | null;
  /**
   * Zero-based index of the reference stroke to highlight (guided trace),
   * or null when no stroke is highlighted. Falls back to the animation
   * index in ANIMATION mode.
   */
  highlightStrokeIndex?: number | null;
}

/** Layer renderer interface. */
export interface LayerRenderer {
  /** Render this layer. */
  render(context: RenderContext): void;
}

/** Pointer input event data. */
export interface PointerInputEvent {
  type: 'down' | 'move' | 'up' | 'cancel';
  point: NormalizedPoint;
  sample: PointerSample;
  pointerId: number;
  pressure?: number;
}

// Re-export shared types for convenience
export type {
  CharacterStrokeData,
  NormalizedPoint,
  PointerSample,
  ReferenceStroke,
  StrokeEvaluation,
  UserStroke,
};
