/**
 * Shape matching algorithms (PRD section 17.7).
 */

export {
  dtw,
  dtwDistance,
  euclideanDistance,
  type DtwResult,
  type PointDistanceFn,
} from "./dtw";

export {
  discreteFrechet,
  discreteFrechetDistance,
  type FrechetResult,
} from "./frechet";

export {
  trajectorySimilarity,
  type TrajectorySimilarityOptions,
  type TrajectorySimilarityResult,
} from "./trajectory";

export {
  pathLength,
  compareLength,
  type LengthComparison,
} from "./length";