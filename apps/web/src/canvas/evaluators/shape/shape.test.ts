/**
 * Unit tests for shape matching: DTW, discrete Frechet, trajectory similarity
 * (PRD sections 17.7, 28.2 "Distance metrics").
 */

import { describe, expect, it } from "vitest";
import type { NormalizedPoint } from "@kanjihanzi/shared";
import {
  discreteFrechet,
  discreteFrechetDistance,
  dtw,
  dtwDistance,
  euclideanDistance,
  trajectorySimilarity,
} from "./index";

const horizontal: NormalizedPoint[] = Array.from({ length: 9 }, (_, i) => ({
  x: 0.2 + (i / 8) * 0.6,
  y: 0.5,
}));

const horizontalNoisy: NormalizedPoint[] = horizontal.map((p, i) => ({
  x: p.x,
  y: p.y + (i % 2 === 0 ? 0.01 : -0.01),
}));

const vertical: NormalizedPoint[] = Array.from({ length: 9 }, (_, i) => ({
  x: 0.5,
  y: 0.2 + (i / 8) * 0.6,
}));

describe("euclideanDistance", () => {
  it("computes 3-4-5 triangle distance", () => {
    expect(euclideanDistance({ x: 0, y: 0 }, { x: 0.3, y: 0.4 })).toBeCloseTo(
      0.5,
      10,
    );
  });

  it("returns 0 for identical points", () => {
    expect(euclideanDistance({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 })).toBe(0);
  });
});

describe("dtw", () => {
  it("returns zero cost for identical sequences", () => {
    const result = dtw(horizontal, horizontal);

    expect(result.totalCost).toBeCloseTo(0, 10);
    expect(result.normalizedCost).toBeCloseTo(0, 10);
    expect(result.pathLength).toBeGreaterThan(0);
  });

  it("handles empty sequences without throwing", () => {
    const result = dtw([], horizontal);

    expect(result.totalCost).toBe(0);
    expect(result.pathLength).toBe(0);
    expect(result.averageCost).toBe(0);
  });

  it("assigns higher cost to a dissimilar trajectory than a similar one", () => {
    const similarCost = dtwDistance(horizontal, horizontalNoisy);
    const dissimilarCost = dtwDistance(horizontal, vertical);

    expect(dissimilarCost).toBeGreaterThan(similarCost);
  });

  it("is tolerant of different sampling densities", () => {
    const sparse = horizontal.filter((_, i) => i % 2 === 0);
    const result = dtw(sparse, horizontal);

    // Same shape, fewer points: cost stays small relative to a full mismatch.
    expect(result.normalizedCost).toBeLessThan(0.1);
    expect(result.normalizedCost).toBeGreaterThanOrEqual(0);
  });

  it("keeps normalizedCost within [0, 1]", () => {
    const result = dtw(horizontal, vertical);
    expect(result.normalizedCost).toBeGreaterThanOrEqual(0);
    expect(result.normalizedCost).toBeLessThanOrEqual(1);
  });

  it("produces averageCost equal to totalCost / pathLength", () => {
    const result = dtw(horizontal, vertical);
    expect(result.averageCost).toBeCloseTo(
      result.totalCost / result.pathLength,
      10,
    );
  });
});

describe("discreteFrechet", () => {
  it("returns 0 for identical sequences", () => {
    const result = discreteFrechet(horizontal, horizontal);

    expect(result.distance).toBeCloseTo(0, 10);
    expect(result.normalizedDistance).toBeCloseTo(0, 10);
  });

  it("handles empty sequences without throwing", () => {
    const result = discreteFrechet([], horizontal);

    expect(result.distance).toBe(0);
    expect(result.normalizedDistance).toBe(0);
    expect(result.pathLength).toBe(0);
  });

  it("is larger for dissimilar trajectories than for similar ones", () => {
    const similar = discreteFrechetDistance(horizontal, horizontalNoisy);
    const dissimilar = discreteFrechetDistance(horizontal, vertical);

    expect(dissimilar).toBeGreaterThan(similar);
    expect(dissimilar).toBeGreaterThan(0);
  });

  it("normalizes to at most 1 (unit-square diagonal)", () => {
    const result = discreteFrechet(
      [{ x: 0, y: 0 }],
      [{ x: 1, y: 1 }],
    );

    expect(result.distance).toBeCloseTo(Math.SQRT2, 10);
    expect(result.normalizedDistance).toBeCloseTo(1, 10);
  });

  it("convenience wrapper returns the coupling distance", () => {
    expect(discreteFrechetDistance(horizontal, horizontal)).toBeCloseTo(0, 10);
  });
});

describe("trajectorySimilarity", () => {
  it("returns similarity 1 for identical trajectories", () => {
    const result = trajectorySimilarity(horizontal, horizontal);

    expect(result.similarity).toBeCloseTo(1, 10);
    expect(result.blendedDistance).toBeCloseTo(0, 10);
    expect(result.normalizedDtw).toBeCloseTo(0, 10);
    expect(result.normalizedFrechet).toBeCloseTo(0, 10);
  });

  it("returns similarity 0 when either sequence is empty", () => {
    const emptyResult = trajectorySimilarity([], horizontal);
    expect(emptyResult.similarity).toBe(0);
    expect(emptyResult.blendedDistance).toBe(1);

    const bothEmpty = trajectorySimilarity([], []);
    expect(bothEmpty.similarity).toBe(0);
  });

  it("rates a noisy-but-similar stroke higher than a perpendicular one", () => {
    const noisyScore = trajectorySimilarity(horizontal, horizontalNoisy);
    const crossScore = trajectorySimilarity(horizontal, vertical);

    expect(noisyScore.similarity).toBeGreaterThan(crossScore.similarity);
    expect(noisyScore.similarity).toBeGreaterThan(0.7);
  });

  it("keeps similarity within [0, 1] for arbitrary inputs", () => {
    const result = trajectorySimilarity(vertical, horizontal);
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(1);
    expect(result.similarity + result.blendedDistance).toBeCloseTo(1, 10);
  });

  it("respects custom DTW/Frechet weights", () => {
    const dtwOnly = trajectorySimilarity(horizontal, horizontalNoisy, {
      dtwWeight: 1,
      frechetWeight: 0,
    });
    const frechetOnly = trajectorySimilarity(horizontal, horizontalNoisy, {
      dtwWeight: 0,
      frechetWeight: 1,
    });

    expect(dtwOnly.blendedDistance).toBeCloseTo(dtwOnly.normalizedDtw, 10);
    expect(frechetOnly.blendedDistance).toBeCloseTo(
      frechetOnly.normalizedFrechet,
      10,
    );
  });
});
