/**
 * Stroke-order animation types (PRD sections 11.3 FR-016..FR-021, 16.7 Mode A, 16.8).
 *
 * The animation module is intentionally decoupled from the rest of the canvas
 * engine: it accepts normalized reference strokes and exposes a small,
 * framework-agnostic state surface that the React hook binds to.
 */

import type {
  CharacterStrokeData,
  NormalizedPoint,
  ReferenceStroke,
} from "@kanjihanzi/shared";

/** Playback speed multiplier. FR-019. */
export type AnimationSpeed = 0.5 | 1 | 2;

/** All supported speed presets (0.5x, 1x, 2x). */
export const ANIMATION_SPEEDS: readonly AnimationSpeed[] = [0.5, 1, 2];

/** Playback lifecycle. FR-018. */
export type AnimationStatus =
  | "idle"
  | "playing"
  | "paused"
  | "completed"
  | "reduced-motion"
  | "unavailable";

/**
 * Whether stroke direction metadata may be treated as authoritative (FR-021).
 * Unverified approximations must never be presented as confirmed direction.
 */
export type DirectionTrust = "verified" | "approximate" | "none";

/** Availability of stroke assets (FR-020). */
export type StrokeDataAvailability = "ready" | "missing" | "partial";

/** Immutable snapshot of the animation state. */
export interface StrokeAnimationState {
  status: AnimationStatus;
  /** Playback speed multiplier. FR-019. */
  speed: AnimationSpeed;
  /** Zero-based index of the stroke currently being drawn. */
  currentStrokeIndex: number;
  /**
   * Arc-length progress through the current stroke, in [0, 1].
   * Always 1 when the animation is completed or in reduced-motion mode.
   */
  strokeProgress: number;
  /** Whether every reference stroke has been fully drawn. */
  isComplete: boolean;
  /** True while prefers-reduced-motion is active and honored. */
  isReducedMotion: boolean;
  /**
   * True when stroke data is missing or incomplete. Consumers must show a
   * fallback UI instead of an empty canvas (FR-020).
   */
  isDataMissing: boolean;
  dataAvailability: StrokeDataAvailability;
  /**
   * True when at least one stroke lacks verified direction data.
   * Consumers must not present such data as authoritative (FR-021).
   */
  hasUnverifiedDirection: boolean;
  directionTrust: DirectionTrust;
  /** Total number of reference strokes in expected writing order (FR-016). */
  strokeCount: number;
  /** 1-based stroke number for display badges (FR-017). 0 when idle. */
  displayStrokeNumber: number;
}

/** Public imperative surface of the controller. FR-018 / FR-019. */
export interface StrokeAnimationControllerLike {
  play(): void;
  pause(): void;
  /** Alias of pause for keyboard bindings (PRD section 13). */
  toggle(): void;
  /** Restart from the first stroke (FR-018). */
  replay(): void;
  setSpeed(speed: AnimationSpeed): void;
  getState(): StrokeAnimationState;
}

/** Constructor options accepted by StrokeAnimationController. */
export interface StrokeAnimationControllerOptions {
  /**
   * Milliseconds allotted to a single point-to-point segment at 1x.
   * Used to scale stroke duration by arc length so short and long strokes
   * keep a perceptually even writing rhythm.
   */
  msPerSegment?: number;
  /** Minimum duration of one stroke in milliseconds at 1x. */
  minStrokeMs?: number;
  /** Maximum duration of one stroke in milliseconds at 1x. */
  maxStrokeMs?: number;
}

/** Resolved options with defaults applied. */
export interface ResolvedStrokeAnimationOptions {
  msPerSegment: number;
  minStrokeMs: number;
  maxStrokeMs: number;
}

/** Snapshot of a single stroke prepared for progressive rendering. */
export interface PreparedStroke {
  reference: ReferenceStroke;
  /** Zero-based order index (FR-016). */
  index: number;
  /** 1-based number shown in the badge (FR-017). */
  number: number;
  /** Cumulative arc length from the first point, same length as points. */
  cumulativeLengths: number[];
  /** Total centerline arc length in normalized units. */
  totalLength: number;
  /** Resolved stroke duration in milliseconds at 1x speed. */
  durationMs: number;
  directionTrust: DirectionTrust;
}

/** Fully validated animation model ready for playback. */
export interface PreparedAnimationModel {
  strokes: PreparedStroke[];
  strokeCount: number;
  dataAvailability: StrokeDataAvailability;
  hasUnverifiedDirection: boolean;
  directionTrust: DirectionTrust;
}

/** Result of preparing arbitrary stroke data for animation. */
export interface PrepareAnimationResult {
  model: PreparedAnimationModel;
  /** Human-readable reason when data could not be prepared (FR-020). */
  unavailableReason?: string;
}

/** Extracts stroke geometry from a CharacterStrokeData asset. */
export type StrokeDataSource =
  | CharacterStrokeData
  | ReferenceStroke[]
  | null
  | undefined;

/** Listener invoked whenever the controller state changes. */
export type StrokeAnimationListener = (state: StrokeAnimationState) => void;

/** Public re-export of shared geometry types used by this module. */
export type { CharacterStrokeData, NormalizedPoint, ReferenceStroke };
