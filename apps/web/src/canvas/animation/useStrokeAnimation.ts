/**
 * useStrokeAnimation — React binding for the stroke-order animation
 * controller (PRD FR-016..FR-021, section 13 accessibility).
 *
 * Owns controller lifecycle (create / destroy), mirrors its state into
 * React via useSyncExternalStore, and keeps prefers-reduced-motion in sync
 * with the matchMedia query so the view switches to static completed
 * strokes without a reload.
 *
 * High-frequency pointer or frame data stays inside the controller; React
 * only re-renders when the published snapshot actually changes.
 */

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnimationSpeed,
  StrokeAnimationState,
  StrokeDataSource,
} from "./types";
import {
  StrokeAnimationController,
  type StrokeAnimationControllerConfig,
} from "./controller";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Initial snapshot used before the controller publishes its first state. */
const IDLE_STATE: StrokeAnimationState = {
  status: "idle",
  speed: 1,
  currentStrokeIndex: 0,
  strokeProgress: 0,
  isComplete: false,
  isReducedMotion: false,
  isDataMissing: true,
  dataAvailability: "missing",
  hasUnverifiedDirection: false,
  directionTrust: "none",
  strokeCount: 0,
  displayStrokeNumber: 0,
};

/** Result returned by useStrokeAnimation. */
export interface UseStrokeAnimationResult {
  /** Immutable state snapshot; safe to pass to renderers. */
  state: StrokeAnimationState;
  /** Start or resume playback (FR-018). */
  play: () => void;
  /** Pause playback, preserving position (FR-018). */
  pause: () => void;
  /** Toggle play/pause — ideal for keyboard bindings (section 13). */
  toggle: () => void;
  /** Restart from the first stroke (FR-018). */
  replay: () => void;
  /** Change playback speed to 0.5x, 1x or 2x (FR-019). */
  setSpeed: (speed: AnimationSpeed) => void;
  /** Replace the stroke data source at runtime. */
  setStrokeData: (data: StrokeDataSource) => void;
  /**
   * True when stroke assets are missing. Consumers must render a fallback
   * message instead of an empty canvas (FR-020).
   */
  isDataMissing: boolean;
  /**
   * True when direction metadata is not fully verified. Never present such
   * data as authoritative stroke direction (FR-021).
   */
  hasUnverifiedDirection: boolean;
  /** True when prefers-reduced-motion is active. */
  prefersReducedMotion: boolean;
  /** Underlying controller for advanced imperative use. */
  controller: StrokeAnimationController;
}

/** Options accepted by useStrokeAnimation. */
export interface UseStrokeAnimationOptions {
  /** Reference stroke data (CharacterStrokeData or bare stroke array). */
  strokeData: StrokeDataSource;
  /** Initial playback speed. Defaults to 1x. */
  initialSpeed?: AnimationSpeed;
  /** Start playing as soon as data becomes available. Defaults to false. */
  autoPlay?: boolean;
  /** Extra controller tuning (segment duration, clamps). */
  controllerOptions?: Omit<
    StrokeAnimationControllerConfig,
    "strokeData" | "environment"
  >;
}

/**
 * Binds a StrokeAnimationController to React.
 *
 * @example
 * ```tsx
 * const { state, play, pause, replay, setSpeed, isDataMissing } =
 *   useStrokeAnimation({ strokeData: character.strokes });
 *
 * if (isDataMissing) return <MissingStrokesFallback />;
 *
 * return <StrokeAnimationCanvas state={state} />;
 * ```
 */
export function useStrokeAnimation(
  options: UseStrokeAnimationOptions,
): UseStrokeAnimationResult {
  const {
    strokeData,
    initialSpeed = 1,
    autoPlay = false,
    controllerOptions,
  } = options;

  // Keep latest data/options in refs so the controller instance stays stable.
  const strokeDataRef = useRef(strokeData);
  strokeDataRef.current = strokeData;

  const controllerOptionsRef = useRef(controllerOptions);
  controllerOptionsRef.current = controllerOptions;

  const [state, setState] = useState<StrokeAnimationState>(IDLE_STATE);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Create the controller once; data updates flow through setStrokeData.
  // Refs are read only on first mount so the instance identity is stable.
  const controller = useMemo(() => {
    return new StrokeAnimationController({
      ...controllerOptionsRef.current,
      strokeData: strokeDataRef.current,
    });
  }, []);

  // Mirror controller state into React.
  useEffect(() => {
    const unsubscribe = controller.onStateChange(setState);
    setState(controller.getState());
    return unsubscribe;
  }, [controller]);

  // Keep prefers-reduced-motion in sync with the media query.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = (event: MediaQueryListEvent | MediaQueryList) => {
      const active = event.matches;
      setPrefersReducedMotion(active);
      controller.setReducedMotion(active);
    };
    handleChange(mediaQuery);
    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, [controller]);

  // Push data updates into the controller.
  useEffect(() => {
    controller.setStrokeData(strokeDataRef.current);
    if (initialSpeed !== 1) {
      controller.setSpeed(initialSpeed);
    }
    // Only react when the identity of the data object changes.
  }, [controller, strokeData, initialSpeed]);

  // Auto-play once real data arrives (skipped under reduced motion).
  useEffect(() => {
    if (!autoPlay) return;
    if (state.isDataMissing) return;
    if (state.isReducedMotion) return;
    if (state.status === "idle" || state.status === "unavailable") {
      controller.play();
    }
  }, [autoPlay, controller, state.isDataMissing, state.isReducedMotion, state.status]);

  // Tear down on unmount.
  useEffect(() => {
    return () => {
      controller.destroy();
    };
  }, [controller]);

  const play = useCallback(() => {
    controller.play();
  }, [controller]);

  const pause = useCallback(() => {
    controller.pause();
  }, [controller]);

  const toggle = useCallback(() => {
    controller.toggle();
  }, [controller]);

  const replay = useCallback(() => {
    controller.replay();
  }, [controller]);

  const setSpeed = useCallback(
    (speed: AnimationSpeed) => {
      controller.setSpeed(speed);
    },
    [controller],
  );

  const setStrokeData = useCallback(
    (data: StrokeDataSource) => {
      controller.setStrokeData(data);
    },
    [controller],
  );

  return {
    state,
    play,
    pause,
    toggle,
    replay,
    setSpeed,
    setStrokeData,
    isDataMissing: state.isDataMissing,
    hasUnverifiedDirection: state.hasUnverifiedDirection,
    prefersReducedMotion,
    controller,
  };
}
