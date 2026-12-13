/**
 * Canvas geometry utilities (PRD sections 16.5, 17.3-17.6).
 *
 * Pure functions covering the evaluation pipeline's geometry steps:
 * coordinate normalization, cleaning, arc-length resampling, path metrics
 * and bounding boxes.
 */

export {
  createPointerSample,
  denormalizePoint,
  fromSourceCoordinates,
  normalizePoint,
} from "./coordinates";

export { cleanStroke, DEFAULT_CLEAN_MIN_DISTANCE, DEFAULT_CORNER_ANGLE_DEG } from "./clean";

export { boundingBox, distance, pathLength } from "./metrics";

export {
  DEFAULT_RESAMPLE_POINT_COUNT,
  MAX_RESAMPLE_POINT_COUNT,
  MIN_RESAMPLE_POINT_COUNT,
  resampleStroke,
} from "./resample";

export type {
  BoundingBox,
  CleanStrokeOptions,
  NormalizedPoint,
  PointerSample,
  ResampleStrokeOptions,
} from "./types";
