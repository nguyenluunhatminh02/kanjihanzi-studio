/**
 * Canvas layer renderers.
 * PRD section 16.3.
 *
 * Each renderer is responsible for drawing one layer of the canvas.
 * Layers are rendered in order from bottom (grid) to top (feedback):
 *
 *   1. gridRenderer            — square background + guidelines
 *   2. characterRenderer       — faint reference outline/centerline
 *   2b. referenceStrokeRenderer — highlight stroke k + stroke numbers
 *   3/4. userStrokeRenderer    — completed + active pointer path
 *   5. feedbackRenderer        — per-stroke pass/fail check/cross markers
 *
 * TODO(engine): compose ReferenceStrokeRenderer in CanvasEngine between
 * CharacterRenderer and UserStrokeRenderer (currently the engine only
 * wires layers 1, 2, 3/4 and 5).
 *
 * All entry points are pure draw functions taking CanvasRenderingContext2D
 * + state; the *Renderer classes are thin LayerRenderer adapters so the
 * engine can compose them.
 */

export {
  GridRenderer,
  gridRenderer,
  DEFAULT_GRID_STYLE,
  type GridStyle,
  type GridRenderState,
} from './GridRenderer';
export {
  CharacterRenderer,
  characterRenderer,
  buildOutlinePath,
  drawReferenceGlyphStroke,
  drawPartialCenterline,
  drawAnimationMarkers,
  resolveGuideOpacity,
  DEFAULT_CHARACTER_STYLE,
  type CharacterStyle,
  type CharacterRenderState,
} from './CharacterRenderer';
export {
  ReferenceStrokeRenderer,
  referenceStrokeRenderer,
  drawReferenceStrokeCenterline,
  drawStrokeAnchors,
  drawStrokeNumberBadge,
  DEFAULT_REFERENCE_STYLE,
  type ReferenceStrokeStyle,
  type ReferenceStrokeRenderState,
} from './ReferenceStrokeRenderer';
export {
  UserStrokeRenderer,
  userStrokeRenderer,
  drawUserStroke,
  DEFAULT_USER_STROKE_STYLE,
  type UserStrokeStyle,
  type UserStrokeRenderState,
} from './UserStrokeRenderer';
export {
  FeedbackRenderer,
  feedbackRenderer,
  drawPassFailMarker,
  drawStrokeIndexBadge,
  drawEvaluatedStrokePath,
  drawEndpointIndicators,
  drawOverallStatus,
  DEFAULT_FEEDBACK_STYLE,
  type FeedbackStyle,
  type FeedbackRenderState,
} from './FeedbackRenderer';
