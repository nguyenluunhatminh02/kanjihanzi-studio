/**
 * Canvas evaluation engine — PRD section 17.2 pipeline entry point.
 *
 * Wires the full pipeline for one attempt:
 *   capture (InputController) -> normalize -> clean -> resample ->
 *   match expected stroke -> calculate geometric metrics ->
 *   apply order/direction rules -> calculate score -> generate feedback.
 *
 * Public entry point: evaluateAttempt(userStrokes, strokeData, options).
 */

import type {
  CharacterStrokeData,
  NormalizedPoint,
  PracticeResult,
  ReferenceStroke,
  StrokeErrorCode,
  StrokeEvaluation,
  StrokeEvaluationMetrics,
  UserStroke,
} from "@kanjihanzi/shared";

import { cleanStroke } from "../geometry/clean";
import { resampleStroke } from "../geometry/resample";
import { trajectorySimilarity } from "./shape/trajectory";
import {
  ALGORITHM_VERSION,
  DEFAULT_PASS_THRESHOLD,
  buildMetricScores,
  calculateScore,
  type ScoreWeights,
} from "./score/ScoreCalculator";
import { CoverageValidator } from "./validators/CoverageValidator";
import { DirectionValidator } from "./validators/DirectionValidator";
import { EndpointMatcher } from "./validators/EndpointMatcher";
import { LengthValidator } from "./validators/LengthValidator";
import {
  formatAttemptFeedback,
  formatStrokeFeedback,
  type StrokeFeedback,
} from "./feedback";

export * from "./types";
export * from "./validators";
export * from "./feedback";

/** Tuning options for evaluateAttempt (PRD 17.6, 17.9, 17.13). */
export interface EvaluateAttemptOptions {
  /** Points per stroke after resampling, clamped to 32–64 (PRD 17.6). */
  resamplePoints?: number;
  /** Minimum gap kept while cleaning samples, normalized units (PRD 17.5). */
  cleanMinDistance?: number;
  /** Pass threshold 0–100 (PRD 17.9, initial hypothesis 70). */
  passThreshold?: number;
  /** Override individual scoring weights (PRD 17.9). */
  weights?: Partial<ScoreWeights>;
  /** Start/end anchor tolerance in normalized units. */
  endpointThreshold?: number;
  /** Direction dot-product threshold in [-1, 1]. */
  directionThreshold?: number;
  /** Minimum reference-path coverage 0–1. */
  minCoverage?: number;
  /** Nearest-neighbor distance for coverage, normalized units. */
  coverageDistance?: number;
  /** Minimum user/reference length ratio before STROKE_TOO_SHORT. */
  minLengthRatio?: number;
  /** Maximum user/reference length ratio before STROKE_TOO_LONG. */
  maxLengthRatio?: number;
  /** Maximum combined endpoint distance for stroke matching. */
  matchThreshold?: number;
  /** Trajectory similarity below this raises SHAPE_MISMATCH. */
  shapeSimilarityThreshold?: number;
}

/** Result of the stroke-order hard gate (PRD 17.8). */
export interface OrderGateResult {
  correct: boolean;
  /** User stroke index of the first out-of-order stroke, if any. */
  firstUnexpectedIndex?: number;
  /** Reference index expected at the failure point. */
  expectedNextIndex?: number;
  /** Reference index the unexpected user stroke actually matched. */
  actualMatchedIndex?: number;
}

/** Full attempt evaluation (PRD 17.10–17.11). */
export interface AttemptEvaluation {
  characterId: string;
  algorithmVersion: string;
  /** One entry per reference stroke, aligned by strokeIndex. */
  strokes: StrokeFeedback[];
  /** Count/order session-level errors (PRD 17.8). */
  sessionErrors: StrokeErrorCode[];
  order: OrderGateResult;
  totalStrokes: number;
  passedStrokes: number;
  missingStrokes: number;
  extraStrokes: number;
  mistakeCount: number;
  overallScore: number;
  result: PracticeResult;
  passed: boolean;
  /** Overall readable message (PRD 17.11). */
  feedback: string;
}

interface ResolvedOptions {
  resamplePoints: number;
  cleanMinDistance: number;
  passThreshold: number;
  weights: ScoreWeights;
  endpointThreshold: number;
  directionThreshold: number;
  minCoverage: number;
  coverageDistance: number;
  minLengthRatio: number;
  maxLengthRatio: number;
  matchThreshold: number;
  shapeSimilarityThreshold: number;
}

const BASE_WEIGHTS: ScoreWeights = {
  trajectory: 0.35,
  endpoints: 0.25,
  direction: 0.2,
  length: 0.1,
  coverage: 0.1,
};

function resolveOptions(options: EvaluateAttemptOptions): ResolvedOptions {
  return {
    resamplePoints: options.resamplePoints ?? 48,
    cleanMinDistance: options.cleanMinDistance ?? 0.005,
    passThreshold: options.passThreshold ?? DEFAULT_PASS_THRESHOLD,
    weights: { ...BASE_WEIGHTS, ...options.weights },
    endpointThreshold: options.endpointThreshold ?? 0.15,
    directionThreshold: options.directionThreshold ?? 0.7,
    minCoverage: options.minCoverage ?? 0.6,
    coverageDistance: options.coverageDistance ?? 0.1,
    minLengthRatio: options.minLengthRatio ?? 0.7,
    maxLengthRatio: options.maxLengthRatio ?? 1.5,
    matchThreshold: options.matchThreshold ?? 0.5,
    shapeSimilarityThreshold: options.shapeSimilarityThreshold ?? 0.45,
  };
}

/** Step 2 — normalize pointer samples to plain 0..1 points. */
function normalizeStroke(stroke: UserStroke): NormalizedPoint[] {
  return stroke.points.map((p) => ({
    x: Math.min(1, Math.max(0, p.x)),
    y: Math.min(1, Math.max(0, p.y)),
  }));
}

function pointDistance(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Step 5 — match each user stroke to a reference stroke by combined
 * endpoint distance (direction-insensitive so a reversed stroke still
 * matches its own reference; direction is judged separately).
 *
 * Greedy 1-1 assignment over all candidate pairs, cheapest first.
 * Pairs beyond `matchThreshold` are not candidates (extra/missing).
 */
function matchStrokes(
  userPoints: NormalizedPoint[][],
  references: readonly ReferenceStroke[],
  threshold: number,
): {
  userToRef: Map<number, number>;
  refToUser: Map<number, number>;
  extraUserIndexes: number[];
  missingRefIndexes: number[];
} {
  type Candidate = { cost: number; user: number; ref: number };
  const candidates: Candidate[] = [];

  for (let u = 0; u < userPoints.length; u++) {
    const points = userPoints[u];
    if (points.length === 0) continue;
    const start = points[0];
    const end = points[points.length - 1];
    for (let r = 0; r < references.length; r++) {
      const ref = references[r];
      const forward =
        pointDistance(start, ref.startAnchor) + pointDistance(end, ref.endAnchor);
      const reverse =
        pointDistance(start, ref.endAnchor) + pointDistance(end, ref.startAnchor);
      const cost = Math.min(forward, reverse);
      if (cost <= threshold) {
        candidates.push({ cost, user: u, ref: r });
      }
    }
  }

  candidates.sort(
    (a, b) => a.cost - b.cost || a.user - b.user || a.ref - b.ref,
  );

  const userToRef = new Map<number, number>();
  const refToUser = new Map<number, number>();
  for (const candidate of candidates) {
    if (userToRef.has(candidate.user) || refToUser.has(candidate.ref)) {
      continue;
    }
    userToRef.set(candidate.user, candidate.ref);
    refToUser.set(candidate.ref, candidate.user);
  }

  // Positional fallback: pair remaining users with remaining refs in order
  // so borderline strokes (short taps, heavy noise) still get evaluated
  // instead of being written off as extra/missing (PRD 28.6 UX rule).
  const freeUsers: number[] = [];
  for (let u = 0; u < userPoints.length; u++) {
    if (!userToRef.has(u)) freeUsers.push(u);
  }
  const freeRefs: number[] = [];
  for (let r = 0; r < references.length; r++) {
    if (!refToUser.has(r)) freeRefs.push(r);
  }
  const fallbackCount = Math.min(freeUsers.length, freeRefs.length);
  for (let i = 0; i < fallbackCount; i++) {
    const u = freeUsers[i];
    const r = freeRefs[i];
    userToRef.set(u, r);
    refToUser.set(r, u);
  }

  const extraUserIndexes: number[] = [];
  for (let u = 0; u < userPoints.length; u++) {
    if (!userToRef.has(u)) extraUserIndexes.push(u);
  }
  const missingRefIndexes: number[] = [];
  for (let r = 0; r < references.length; r++) {
    if (!refToUser.has(r)) missingRefIndexes.push(r);
  }

  return { userToRef, refToUser, extraUserIndexes, missingRefIndexes };
}

/**
 * Step 6/7 — stroke-order hard gate (PRD 17.8).
 *
 * Walks user strokes in drawing order. A matched stroke whose reference
 * index skips a reference that a LATER stroke will draw is the first
 * unexpected stroke. Gaps over never-drawn (missing) references are not
 * order violations — those are reported by the count/missing rules.
 */
function validateOrder(
  userToRef: Map<number, number>,
  refToUser: Map<number, number>,
  userCount: number,
): OrderGateResult {
  let nextExpected = 0;

  for (let i = 0; i < userCount; i++) {
    const matched = userToRef.get(i);
    if (matched === undefined) continue; // extra stroke — count rule handles it

    if (matched === nextExpected) {
      nextExpected = matched + 1;
      continue;
    }

    if (matched > nextExpected) {
      // Skipped references: order violation only if one of them is drawn later.
      let drawnLater = false;
      for (let r = nextExpected; r < matched; r++) {
        if (refToUser.has(r)) {
          drawnLater = true;
          break;
        }
      }
      if (drawnLater) {
        return {
          correct: false,
          firstUnexpectedIndex: i,
          expectedNextIndex: nextExpected,
          actualMatchedIndex: matched,
        };
      }
      // All skipped references are missing — continue past them.
      nextExpected = matched + 1;
      continue;
    }

    // matched < nextExpected: reference already consumed (duplicate path).
    return {
      correct: false,
      firstUnexpectedIndex: i,
      expectedNextIndex: nextExpected,
      actualMatchedIndex: matched,
    };
  }

  return { correct: true };
}

/** Evaluate one matched user/reference pair (PRD 17.7–17.9). */
function evaluatePair(
  userStroke: UserStroke,
  cleanedUser: NormalizedPoint[],
  reference: ReferenceStroke,
  order: OrderGateResult,
  isUnexpected: boolean,
  opts: ResolvedOptions,
): StrokeEvaluation {
  const resampledUser = resampleStroke(cleanedUser, {
    pointCount: opts.resamplePoints,
  });
  const resampledRef = resampleStroke(reference.centerline, {
    pointCount: opts.resamplePoints,
  });

  const input = {
    userStroke,
    referenceStroke: reference,
    normalizedUserPoints: resampledUser,
  };

  const endpointMatcher = new EndpointMatcher(
    opts.endpointThreshold,
    opts.endpointThreshold,
  );
  let endpoint = endpointMatcher.validate(input);
  if (!reference.directionVerified) {
    // Without verified direction the start/end anchors are not authoritative
    // (PRD 16.8: unverified data must not be presented as stroke direction),
    // so accept whichever anchor pairing fits better instead of blaming the
    // learner for a reversal we cannot prove (PRD 17.9).
    const swapped = endpointMatcher.validate({
      ...input,
      referenceStroke: {
        ...reference,
        startAnchor: reference.endAnchor,
        endAnchor: reference.startAnchor,
      },
    });
    const forwardCost =
      (endpoint.metrics?.startDistance ?? 0) +
      (endpoint.metrics?.endDistance ?? 0);
    const swappedCost =
      (swapped.metrics?.startDistance ?? 0) +
      (swapped.metrics?.endDistance ?? 0);
    if (swappedCost < forwardCost) {
      endpoint = swapped;
    }
  }
  const direction = new DirectionValidator(opts.directionThreshold).validate(input);
  const length = new LengthValidator(
    opts.minLengthRatio,
    opts.maxLengthRatio,
  ).validate(input);
  const coverage = new CoverageValidator(
    opts.minCoverage,
    opts.coverageDistance,
  ).validate(input);

  const trajectory = trajectorySimilarity(resampledUser, resampledRef);

  const errors: StrokeErrorCode[] = [
    ...endpoint.errors,
    ...direction.errors,
    ...length.errors,
    ...coverage.errors,
  ];
  if (trajectory.similarity < opts.shapeSimilarityThreshold) {
    errors.push("SHAPE_MISMATCH");
  }
  if (isUnexpected && !order.correct) {
    errors.push("WRONG_ORDER");
  }

  const rawDirection = reference.directionVerified
    ? direction.metrics?.directionSimilarity
    : undefined;

  const metrics: StrokeEvaluationMetrics = {
    startDistance: endpoint.metrics?.startDistance ?? 1,
    endDistance: endpoint.metrics?.endDistance ?? 1,
    trajectoryDistance: 1 - trajectory.similarity,
    lengthRatio: length.metrics?.lengthRatio ?? 0,
    coverage: coverage.metrics?.coverage ?? 0,
  };
  if (rawDirection !== undefined) {
    // Shared contract + attempt schema require 0..1; raw dot is -1..1.
    metrics.directionSimilarity = Math.min(1, Math.max(0, (rawDirection + 1) / 2));
  }

  const metricScores = buildMetricScores({
    ...metrics,
    // ScoreCalculator maps direction with (x+1)/2, so feed it the raw dot.
    directionSimilarity: rawDirection,
  });

  const scoreResult = calculateScore(
    metricScores,
    errors,
    {
      directionExcluded: !reference.directionVerified,
      strokeOrderFailed: isUnexpected && !order.correct,
    },
    { weights: opts.weights, passThreshold: opts.passThreshold },
  );

  return {
    strokeIndex: reference.index,
    // A stroke that reports any error is not a pass: the score grades how
    // close it was, the error codes decide what still needs work (PRD 17.10).
    passed: scoreResult.passed && scoreResult.errors.length === 0,
    score: scoreResult.score,
    errors: scoreResult.errors,
    metrics,
  };
}

/** Missing reference stroke: never drawn (PRD 17.10). */
function missingEvaluation(reference: ReferenceStroke): StrokeEvaluation {
  return {
    strokeIndex: reference.index,
    passed: false,
    score: 0,
    errors: ["INSUFFICIENT_COVERAGE"],
    metrics: { coverage: 0, trajectoryDistance: 1 },
  };
}

/**
 * Evaluate a complete writing attempt against reference stroke data
 * (PRD section 17.2 pipeline).
 *
 * @param userStrokes - Captured strokes in drawing order (PRD 16.4).
 * @param strokeData - Reference stroke data for the character (PRD 16.8).
 * @param options - Tuning options; defaults follow the PRD profile.
 */
export function evaluateAttempt(
  userStrokes: UserStroke[],
  strokeData: CharacterStrokeData,
  options: EvaluateAttemptOptions = {},
): AttemptEvaluation {
  const opts = resolveOptions(options);
  const references = [...strokeData.strokes].sort((a, b) => a.index - b.index);
  const totalStrokes = references.length;

  // Steps 2–4: normalize, clean, (resample happens per pair).
  const cleanedUsers = userStrokes.map((stroke) =>
    cleanStroke(normalizeStroke(stroke), {
      minDistance: opts.cleanMinDistance,
    }),
  );

  // Step 5: match user strokes to reference strokes.
  const { userToRef, refToUser, extraUserIndexes, missingRefIndexes } =
    matchStrokes(cleanedUsers, references, opts.matchThreshold);

  // Steps 6–7: order hard gate + per-pair geometry.
  const order = validateOrder(userToRef, refToUser, userStrokes.length);
  const unexpectedRef = order.correct ? undefined : order.actualMatchedIndex;

  const strokes: StrokeFeedback[] = references.map((reference, refIndex) => {
    const userIndex = refToUser.get(refIndex);
    let evaluation: StrokeEvaluation;

    if (userIndex === undefined || userStrokes[userIndex] === undefined) {
      evaluation = missingEvaluation(reference);
    } else {
      evaluation = evaluatePair(
        userStrokes[userIndex],
        cleanedUsers[userIndex],
        reference,
        order,
        unexpectedRef === refIndex,
        opts,
      );
    }

    const missing = userIndex === undefined;
    const feedback = formatStrokeFeedback(evaluation.errors, {
      strokeNumber: reference.index + 1,
      expectedNextNumber:
        order.expectedNextIndex !== undefined
          ? order.expectedNextIndex + 1
          : undefined,
      missing,
    });

    return { ...evaluation, feedback };
  });

  // Session-level count rules (PRD 17.8: count + order gates).
  const sessionErrors: StrokeErrorCode[] = [];
  if (missingRefIndexes.length > 0) sessionErrors.push("STROKE_TOO_SHORT");
  if (extraUserIndexes.length > 0) sessionErrors.push("STROKE_TOO_LONG");
  if (!order.correct) sessionErrors.push("WRONG_ORDER");

  const passedStrokes = strokes.filter((s) => s.passed).length;
  const missingStrokes = missingRefIndexes.length;
  const extraStrokes = extraUserIndexes.length;
  const mistakeCount = totalStrokes - passedStrokes + extraStrokes;

  const overallScore =
    totalStrokes > 0
      ? Math.round(
          strokes.reduce((sum, s) => sum + s.score, 0) / totalStrokes,
        )
      : 0;

  let result: PracticeResult;
  if (totalStrokes === 0 || userStrokes.length === 0 || missingStrokes > 0) {
    result = "INCOMPLETE";
  } else if (
    extraStrokes === 0 &&
    order.correct &&
    passedStrokes === totalStrokes &&
    overallScore >= opts.passThreshold
  ) {
    result = "PASSED";
  } else {
    result = "NEEDS_IMPROVEMENT";
  }

  const firstFailedStrokeIndex = strokes.findIndex((s) => !s.passed);
  const feedback = formatAttemptFeedback({
    result,
    totalStrokes,
    passedStrokes,
    userStrokeCount: userStrokes.length,
    missingStrokes,
    extraStrokes,
    order,
    firstFailedStrokeIndex,
  });

  return {
    characterId: strokeData.characterId,
    algorithmVersion: ALGORITHM_VERSION,
    strokes,
    sessionErrors,
    order,
    totalStrokes,
    passedStrokes,
    missingStrokes,
    extraStrokes,
    mistakeCount,
    overallScore,
    result,
    passed: result === "PASSED",
    feedback,
  };
}
