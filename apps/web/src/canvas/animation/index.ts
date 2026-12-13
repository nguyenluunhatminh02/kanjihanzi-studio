/**
 * Canvas stroke-order animation module (PRD FR-016..FR-021, E05-05).
 *
 * Public surface:
 * - types: state, speed, status and controller contracts
 * - prepare: arc-length preparation of reference centerlines
 * - renderer: pure canvas painting of progressive strokes + badges
 * - controller: framework-agnostic playback engine
 * - useStrokeAnimation: React hook binding the controller to components
 */

export * from "./types";
export * from "./prepare";
export * from "./renderer";
export * from "./controller";
export { useStrokeAnimation } from "./useStrokeAnimation";
export type {
  UseStrokeAnimationOptions,
  UseStrokeAnimationResult,
} from "./useStrokeAnimation";
