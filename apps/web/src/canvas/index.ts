/**
 * Canvas engine public API (PRD section 16).
 *
 * Import WritingCanvas via next/dynamic with ssr: false from practice pages.
 */

// Main component
export { WritingCanvas, default as WritingCanvasDefault } from './WritingCanvas';

// Provenance badge (source · version · validation status)
export {
  StrokeProvenanceBadge,
  resolveSourceName,
  resolveQualityStatus,
} from './StrokeProvenanceBadge';
export type { StrokeProvenanceBadgeProps } from './StrokeProvenanceBadge';

// Types
export type {
  CanvasMode,
  CanvasState,
  FeedbackOverlay,
  LayerRenderer,
  PointerInputEvent,
  RenderContext,
  WritingCanvasProps,
} from './types';

// Engine
export { CanvasEngine } from './engine/CanvasEngine';

// Input
export { InputController, distance } from './input/InputController';
export { normalizePoint, pathLength, generateStrokeId, sampleToPoint } from './input/types';
export type { InputControllerOptions, InputControllerState } from './input/types';

// Renderers
export { GridRenderer } from './renderers/GridRenderer';
export { CharacterRenderer } from './renderers/CharacterRenderer';
export { ReferenceStrokeRenderer } from './renderers/ReferenceStrokeRenderer';
export { UserStrokeRenderer } from './renderers/UserStrokeRenderer';
export { FeedbackRenderer } from './renderers/FeedbackRenderer';

// Geometry
export {
  normalizePoint as normalizeCanvasPoint,
  denormalizePoint,
  createPointerSample,
  fromSourceCoordinates,
} from './geometry/coordinates';

// Hooks
export { useCanvas, useStrokeOperations } from './hooks/useCanvas';
export type { UseCanvasResult, UseCanvasOptions } from './hooks/useCanvas';
