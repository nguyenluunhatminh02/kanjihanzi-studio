/**
 * Canvas rendering engine.
 * Orchestrates layer rendering with requestAnimationFrame loop.
 * PRD section 16.2, 16.3.
 */

import type {
  CanvasMode,
  CanvasState,
  CharacterStrokeData,
  FeedbackOverlay,
  LayerRenderer,
} from '../types';
import { GridRenderer } from '../renderers/GridRenderer';
import { CharacterRenderer } from '../renderers/CharacterRenderer';
import { ReferenceStrokeRenderer } from '../renderers/ReferenceStrokeRenderer';
import { UserStrokeRenderer } from '../renderers/UserStrokeRenderer';
import { FeedbackRenderer } from '../renderers/FeedbackRenderer';

/** Default canvas dimensions. */
const DEFAULT_SIZE = 400;

/** Engine responsible for canvas rendering lifecycle. */
export class CanvasEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private renderers: LayerRenderer[] = [];
  private state: CanvasState;
  private rafId: number | null = null;
  private needsRender = true;
  private lastTimestamp = 0;

  private strokeData: CharacterStrokeData | null = null;
  private mode: CanvasMode = 'FREEHAND';
  private showGuide = true;
  private feedbackOverlay: FeedbackOverlay | null = null;
  /** Zero-based index of the stroke to highlight in the reference layer (trace mode). */
  private highlightStrokeIndex: number | null = null;

  constructor() {
    this.state = {
      completedStrokes: [],
      activeStroke: null,
      isDrawing: false,
      width: DEFAULT_SIZE,
      height: DEFAULT_SIZE,
      dpr: 1,
      animationFrameId: null,
      animation: {
        isPlaying: false,
        currentStrokeIndex: 0,
        progress: 0,
        speed: 1,
      },
    };

    this.renderers = [
      new GridRenderer(),
      new CharacterRenderer(),
      new ReferenceStrokeRenderer(),
      new UserStrokeRenderer(),
      new FeedbackRenderer(),
    ];
  }

  /** Attach to a canvas element and start the render loop. */
  attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2d context from canvas');
    }
    this.ctx = ctx;

    this.startLoop();
  }

  /** Detach from canvas and stop the render loop. */
  detach(): void {
    this.stopLoop();
    this.canvas = null;
    this.ctx = null;
  }

  /** Update canvas dimensions (from ResizeObserver). */
  resize(width: number, height: number, dpr: number): void {
    if (!this.canvas || !this.ctx) {
      return;
    }

    // Skip if unchanged
    if (this.state.width === width && this.state.height === height && this.state.dpr === dpr) {
      return;
    }

    this.state.width = width;
    this.state.height = height;
    this.state.dpr = dpr;

    // Set physical canvas size
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    // Scale context for DPR
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.invalidate();
  }

  /** Update stroke data reference. */
  setStrokeData(data: CharacterStrokeData | null): void {
    this.strokeData = data;
    this.invalidate();
  }

  /** Update writing mode. */
  setMode(mode: CanvasMode): void {
    this.mode = mode;
    this.invalidate();
  }

  /** Update guide visibility. */
  setShowGuide(show: boolean): void {
    this.showGuide = show;
    this.invalidate();
  }

  /** Update feedback overlay. */
  setFeedbackOverlay(overlay: FeedbackOverlay | null): void {
    this.feedbackOverlay = overlay;
    this.invalidate();
  }

  /** Update the reference stroke highlight index (trace mode guidance). */
  setHighlightStrokeIndex(index: number | null): void {
    this.highlightStrokeIndex = index;
    this.invalidate();
  }

  /** Update completed strokes. */
  setCompletedStrokes(strokes: CanvasState['completedStrokes']): void {
    this.state.completedStrokes = strokes;
    this.invalidate();
  }

  /** Update active stroke (being drawn). */
  setActiveStroke(stroke: CanvasState['activeStroke']): void {
    this.state.activeStroke = stroke;
    this.invalidate();
  }

  /** Set drawing state. */
  setDrawing(isDrawing: boolean): void {
    this.state.isDrawing = isDrawing;
  }

  /** Get current state (read-only for external access). */
  getState(): Readonly<CanvasState> {
    return this.state;
  }

  /** Mark canvas as needing re-render and wake the loop if idle. */
  invalidate(): void {
    this.needsRender = true;
    if (this.rafId === null && this.canvas) {
      this.startLoop();
    }
  }

  /** Start animation playback. */
  playAnimation(): void {
    this.state.animation.isPlaying = true;
    this.state.animation.currentStrokeIndex = 0;
    this.state.animation.progress = 0;
    this.invalidate();
  }

  /** Pause animation playback. */
  pauseAnimation(): void {
    this.state.animation.isPlaying = false;
  }

  /** Resume animation playback. */
  resumeAnimation(): void {
    if (
      this.strokeData &&
      this.state.animation.currentStrokeIndex < this.strokeData.strokes.length
    ) {
      this.state.animation.isPlaying = true;
    }
  }

  /** Replay animation from start. */
  replayAnimation(): void {
    this.playAnimation();
  }

  /** Set animation speed multiplier. */
  setAnimationSpeed(speed: number): void {
    this.state.animation.speed = Math.max(0.25, Math.min(4, speed));
  }

  /** Clear all user strokes. */
  clearStrokes(): void {
    this.state.completedStrokes = [];
    this.state.activeStroke = null;
    this.invalidate();
  }

  /** Undo last completed stroke. */
  undoStroke(): boolean {
    if (this.state.completedStrokes.length === 0) {
      return false;
    }
    this.state.completedStrokes.pop();
    this.invalidate();
    return true;
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      return;
    }

    const loop = (timestamp: number) => {
      // Schedule next frame first so a renderer exception cannot kill the loop.
      this.rafId = requestAnimationFrame(loop);
      try {
        this.tick(timestamp);
      } catch (err) {
        console.error('[CanvasEngine] render error:', err);
      }
    };

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick(timestamp: number): void {
    // Update animation if playing
    if (this.state.animation.isPlaying && this.strokeData) {
      this.updateAnimation(timestamp);
      this.needsRender = true;
    }

    // Stop the loop when idle to avoid burning CPU/battery.
    if (!this.needsRender && !this.state.animation.isPlaying) {
      this.stopLoop();
      return;
    }

    if (!this.ctx || !this.canvas) {
      return;
    }

    this.needsRender = false;
    this.render();
  }

  private updateAnimation(timestamp: number): void {
    const anim = this.state.animation;
    const strokeData = this.strokeData;
    if (!strokeData || strokeData.strokes.length === 0) {
      anim.isPlaying = false;
      return;
    }

    // Real delta-time so animation speed is frame-rate independent.
    const deltaMs = Math.min(timestamp - this.lastTimestamp, 100);
    this.lastTimestamp = timestamp;
    const speedFactor = anim.speed * (deltaMs / 1000);
    anim.progress += speedFactor;

    if (anim.progress >= 1) {
      anim.progress = 0;
      anim.currentStrokeIndex++;

      if (anim.currentStrokeIndex >= strokeData.strokes.length) {
        anim.isPlaying = false;
        anim.currentStrokeIndex = strokeData.strokes.length - 1;
        anim.progress = 1;
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) {
      return;
    }

    const { width, height, dpr } = this.state;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    const renderContext = {
      ctx,
      width,
      height,
      dpr,
      state: this.state,
      strokeData: this.strokeData,
      mode: this.mode,
      showGuide: this.showGuide,
      feedbackOverlay: this.feedbackOverlay,
      highlightStrokeIndex: this.highlightStrokeIndex,
    };

    // Render each layer in order
    for (const renderer of this.renderers) {
      renderer.render(renderContext);
    }
  }
}
