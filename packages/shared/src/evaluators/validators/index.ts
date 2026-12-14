/**
 * Evaluation validators for the Canvas Writing Engine (PRD section 17).
 *
 * Each validator checks a specific dimension of stroke evaluation and returns
 * StrokeErrorCode[] from @kanjihanzi/shared.
 */

export { StrokeCountValidator } from './StrokeCountValidator';
export { StrokeOrderValidator } from './StrokeOrderValidator';
export type { StrokeOrderResult } from './StrokeOrderValidator';
export { DirectionValidator } from './DirectionValidator';
export { EndpointMatcher } from './EndpointMatcher';
export { LengthValidator } from './LengthValidator';
export { CoverageValidator } from './CoverageValidator';
