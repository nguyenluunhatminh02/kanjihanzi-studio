/**
 * StrokeOrderAnimationController — framework-agnostic playback engine
 * for stroke-order animation (PRD FR-016..FR-021, E05-05).
 *
 * Responsibilities:
 * - Drive a requestAnimationFrame loop that advances stroke progress.
 * - Expose play / pause / replay / speed controls (FR-018, FR-019).
 * - Honor prefers-reduced-motion by rendering static completed strokes
 *   instead of animating (PRD section 13).
 * - Degrade gracefully when stroke data is missing (FR-020).
 * - Surface direction-trust metadata so consumers never present unverified
 *   direction data as authoritative (FR-021).
 *
 * The controller keeps high-frequency progress out of React state: callers
 * subscribe with onStateChange and forward only meaningful snapshots.
 */

import type {
  AnimationSpeed,
  AnimationStatus,
  StrokeAnimationControllerLike,
  StrokeAnimationControllerOptions,
  StrokeAnimationListener,
  StrokeAnimationState,
  StrokeDataSource,
} from "./types";
import { ANIMATION_SPEEDS } from "./types";
import { prepareStrokeAnimation } from "./prepare";
import type { PreparedAnimationModel } from "./types";

const DEFAULT_OPTIONS: Required<StrokeAnimationControllerOptions> = {
  msPerSegment: 90,
  minStrokeMs: 400,
  maxStrokeMs: 1400,
};

/** Injected environment so the controller is testable outside a browser. */
export interface StrokeAnimationEnvironment {
  /** Schedules one animation frame; returns a cancel function. */
  requestAnimationFrame(callback: (now: number) => void): () => void;
  /** Reports the user's reduced-motion preference. */
  prefersReducedMotion(): boolean;
  /** Current wall-clock time in milliseconds. */
  now(): number;
}

/** Browser-backed environment (default). */
export function createBrowserEnvironment(): StrokeAnimationEnvironment {
  return {
    requestAnimationFrame(callback) {
      const id = window.requestAnimationFrame(callback);
      return () => window.cancelAnimationFrame(id);
    },
    prefersReducedMotion() {
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return false;
      }
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    },
    now() {
      return performance.now();
    },
  };
}

/**
 * Computes the arc-length progress for stroke `index` after `elapsedMs`
 * milliseconds of playback at the given speed.
 *
 * Strokes play sequentially: earlier strokes are fully drawn, the current
 * stroke is partial, later strokes are untouched (progress 0).
 */
export function computeProgress(
  model: PreparedAnimationModel,
  index: number,
  elapsedMs: number,
  speed: AnimationSpeed,
): number {
  const stroke = model.strokes[index];
  if (!stroke) {
    return 1;
  }
  const scaled = elapsedMs * speed;
  return Math.min(1, Math.max(0, scaled / stroke.durationMs));
}

/** Options for constructing a controller. */
export interface StrokeAnimationControllerConfig
  extends StrokeAnimationControllerOptions {
  /** Initial stroke data. May be null; playback reports "unavailable". */
  strokeData?: StrokeDataSource;
  /** Overridable environment (tests, SSR). */
  environment?: StrokeAnimationEnvironment;
}

/**
 * Playback controller for stroke-order animation.
 *
 * Typical React usage:
 * ```ts
 * const controller = new StrokeAnimationController({ strokeData });
 * const unsubscribe = controller.onStateChange(setState);
 * controller.play();
 * // later: controller.destroy();
 * ```
 */
export class StrokeAnimationController
  implements StrokeAnimationControllerLike
{
  private readonly options: Required<StrokeAnimationControllerOptions>;
  private readonly environment: StrokeAnimationEnvironment;
  private readonly listeners = new Set<StrokeAnimationListener>();

  private model: PreparedAnimationModel;
  private status: AnimationStatus = "idle";
  private speed: AnimationSpeed = 1;
  private currentStrokeIndex = 0;
  private strokeProgress = 0;
  /** Accumulated unscaled playback time for the current stroke. */
  private strokeElapsedMs = 0;
  /** Wall-clock timestamp of the last frame while playing. */
  private lastFrameTime: number | null = null;
  private cancelFrame: (() => void) | null = null;
  private reducedMotion = false;
  private destroyed = false;

  constructor(config: StrokeAnimationControllerConfig = {}) {
    this.options = {
      msPerSegment: config.msPerSegment ?? DEFAULT_OPTIONS.msPerSegment,
      minStrokeMs: config.minStrokeMs ?? DEFAULT_OPTIONS.minStrokeMs,
      maxStrokeMs: config.maxStrokeMs ?? DEFAULT_OPTIONS.maxStrokeMs,
    };
    this.environment = config.environment ?? createBrowserEnvironment();
    this.model = prepareStrokeAnimation(config.strokeData ?? null, this.options)
      .model;
    this.reducedMotion = this.environment.prefersReducedMotion();
    this.resetPlaybackPosition();
    this.applyReducedMotionPreference(true);
  }

  // ---------------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------------

  /**
   * Replaces the stroke data source. Restarts playback position and, when
   * reduced motion is active, immediately shows static completed strokes.
   */
  setStrokeData(source: StrokeDataSource): void {
    if (this.destroyed) return;
    const prepared = prepareStrokeAnimation(source, this.options);
    this.model = prepared.model;
    this.stopFrameLoop();
    this.resetPlaybackPosition();
    this.applyReducedMotionPreference(true);
    this.emit();
  }

  /** Returns the prepared model (immutable snapshot). */
  getModel(): PreparedAnimationModel {
    return this.model;
  }

  // ---------------------------------------------------------------------
  // Playback controls (FR-018, FR-019)
  // ---------------------------------------------------------------------

  /** Starts or resumes playback from the current position. */
  play(): void {
    if (this.destroyed) return;
    if (this.model.dataAvailability === "missing") {
      this.status = "unavailable";
      this.emit();
      return;
    }
    if (this.reducedMotion) {
      // Reduced motion: skip progressive drawing, show everything static.
      this.renderStaticCompleted();
      this.emit();
      return;
    }
    if (this.status === "completed") {
      // Playing again after completion restarts the sequence (FR-018).
      this.resetPlaybackPosition();
    }
    if (this.status === "playing") {
      return;
    }
    this.status = "playing";
    this.lastFrameTime = null;
    this.startFrameLoop();
    this.emit();
  }

  /** Pauses playback, preserving the current stroke and progress (FR-018). */
  pause(): void {
    if (this.destroyed) return;
    if (this.status !== "playing") {
      if (this.status === "completed" || this.status === "idle") {
        this.status = "paused";
        this.emit();
      }
      return;
    }
    this.stopFrameLoop();
    this.status = "paused";
    this.lastFrameTime = null;
    this.emit();
  }

  /** Toggles between playing and paused (keyboard binding helper). */
  toggle(): void {
    if (this.status === "playing") {
      this.pause();
    } else {
      this.play();
    }
  }

  /**
   * Restarts the sequence from the first stroke (FR-018).
   * Under reduced motion this re-renders the static completed view.
   */
  replay(): void {
    if (this.destroyed) return;
    this.stopFrameLoop();
    this.resetPlaybackPosition();
    if (this.reducedMotion) {
      this.renderStaticCompleted();
      this.emit();
      return;
    }
    if (this.model.dataAvailability === "missing") {
      this.status = "unavailable";
      this.emit();
      return;
    }
    this.status = "playing";
    this.lastFrameTime = null;
    this.startFrameLoop();
    this.emit();
  }

  /**
   * Sets the playback speed. Supported presets: 0.5x, 1x, 2x (FR-019).
   * Unknown values are ignored.
   */
  setSpeed(speed: AnimationSpeed): void {
    if (this.destroyed) return;
    if (!ANIMATION_SPEEDS.includes(speed)) {
      return;
    }
    this.speed = speed;
    this.emit();
  }

  // ---------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------

  /** Returns the current immutable state snapshot. */
  getState(): StrokeAnimationState {
    const strokeCount = this.model.strokeCount;
    const displayStrokeNumber =
      this.model.dataAvailability === "missing"
        ? 0
        : this.status === "completed"
          ? strokeCount
          : this.currentStrokeIndex + 1;

    return {
      status: this.status,
      speed: this.speed,
      currentStrokeIndex: this.currentStrokeIndex,
      strokeProgress: this.strokeProgress,
      isComplete: this.status === "completed",
      isReducedMotion: this.reducedMotion,
      isDataMissing: this.model.dataAvailability === "missing",
      dataAvailability: this.model.dataAvailability,
      hasUnverifiedDirection: this.model.hasUnverifiedDirection,
      directionTrust: this.model.directionTrust,
      strokeCount,
      displayStrokeNumber,
    };
  }

  /** Subscribes to state changes. Returns an unsubscribe function. */
  onStateChange(listener: StrokeAnimationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Marks reduced-motion as active or inactive from an external source
   * (e.g. a matchMedia listener managed by the React hook).
   */
  setReducedMotion(active: boolean): void {
    if (this.destroyed) return;
    this.applyReducedMotionPreference(active);
    this.emit();
  }

  /** Stops all timers and releases listeners. Safe to call twice. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopFrameLoop();
    this.listeners.clear();
  }

  // ---------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------

  private emit(): void {
    if (this.destroyed) return;
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private resetPlaybackPosition(): void {
    this.strokeElapsedMs = 0;
    this.lastFrameTime = null;
    if (this.model.dataAvailability === "missing") {
      this.status = "unavailable";
      this.currentStrokeIndex = 0;
      this.strokeProgress = 0;
      return;
    }
    if (this.reducedMotion) {
      this.status = "reduced-motion";
      this.currentStrokeIndex = Math.max(0, this.model.strokes.length - 1);
      this.strokeProgress = 1;
      return;
    }
    this.status = "idle";
    this.currentStrokeIndex = 0;
    this.strokeProgress = 0;
  }

  /**
   * Applies prefers-reduced-motion: static completed strokes, no rAF loop
   * (PRD section 13).
   */
  private applyReducedMotionPreference(force = false): void {
    const prefers = this.environment.prefersReducedMotion();
    if (!force && prefers === this.reducedMotion) {
      return;
    }
    this.reducedMotion = prefers;
    this.stopFrameLoop();
    if (prefers) {
      this.renderStaticCompleted();
    } else if (this.status === "reduced-motion") {
      this.resetPlaybackPosition();
    }
  }

  /** Jumps to the fully-drawn static view used under reduced motion. */
  private renderStaticCompleted(): void {
    if (this.model.dataAvailability === "missing") {
      this.status = "unavailable";
      this.currentStrokeIndex = 0;
      this.strokeProgress = 0;
      return;
    }
    this.status = "reduced-motion";
    this.currentStrokeIndex = Math.max(0, this.model.strokes.length - 1);
    this.strokeProgress = 1;
    this.strokeElapsedMs =
      this.model.strokes[this.currentStrokeIndex]?.durationMs ?? 0;
  }

  private startFrameLoop(): void {
    // Cancel any pending frame without clearing lastFrameTime so the next
    // onFrame call receives a correct delta.
    if (this.cancelFrame) {
      this.cancelFrame();
      this.cancelFrame = null;
    }
    this.cancelFrame = this.environment.requestAnimationFrame((now) => {
      this.onFrame(now);
    });
  }

  /** Cancels the pending frame and resets the time baseline. */
  private stopFrameLoop(): void {
    if (this.cancelFrame) {
      this.cancelFrame();
      this.cancelFrame = null;
    }
    this.lastFrameTime = null;
  }

  private onFrame(now: number): void {
    if (this.destroyed || this.status !== "playing") {
      return;
    }

    if (this.lastFrameTime === null) {
      this.lastFrameTime = now;
    }
    const deltaMs = Math.max(0, now - this.lastFrameTime);
    this.lastFrameTime = now;

    this.strokeElapsedMs += deltaMs;
    const stroke = this.model.strokes[this.currentStrokeIndex];

    if (!stroke) {
      this.status = "completed";
      this.strokeProgress = 1;
      this.emit();
      return;
    }

    const progress = computeProgress(
      this.model,
      this.currentStrokeIndex,
      this.strokeElapsedMs,
      this.speed,
    );
    this.strokeProgress = progress;

    if (progress >= 1) {
      // Carry over excess time to the next stroke so playback stays smooth.
      const strokeDuration = stroke.durationMs;
      const excessMs =
        (this.strokeElapsedMs * this.speed - strokeDuration) / this.speed;

      // Advance to the next stroke in defined order (FR-016).
      if (this.currentStrokeIndex + 1 < this.model.strokes.length) {
        this.currentStrokeIndex += 1;
        this.strokeElapsedMs = Math.max(0, excessMs);
        this.strokeProgress = 0;
        this.emit();
      } else {
        this.status = "completed";
        this.strokeProgress = 1;
        this.emit();
        return;
      }
    } else {
      this.emit();
    }

    this.startFrameLoop();
  }
}
