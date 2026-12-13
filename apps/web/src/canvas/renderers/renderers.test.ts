/**
 * Unit tests for canvas layer renderers (PRD sections 16.3, 16.7, 17.10).
 *
 * Run with: npx vitest run src/canvas/renderers
 */

import { describe, it, expect, vi } from "vitest";
import type { CharacterStrokeData, ReferenceStroke, StrokeEvaluation } from "@kanjihanzi/shared";
import { gridRenderer, DEFAULT_GRID_STYLE } from "./GridRenderer";
import { characterRenderer } from "./CharacterRenderer";
import { referenceStrokeRenderer, drawStrokeNumberBadge } from "./ReferenceStrokeRenderer";
import { userStrokeRenderer } from "./UserStrokeRenderer";
import { feedbackRenderer, drawPassFailMarker } from "./FeedbackRenderer";
import type { FeedbackOverlay } from "../types";

/** Minimal recording mock of CanvasRenderingContext2D. */
function createMockCtx() {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const record =
    (method: string) =>
    (...args: unknown[]) => {
      calls.push({ method, args });
    };

  const ctx = {
    save: record("save"),
    restore: record("restore"),
    beginPath: record("beginPath"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    quadraticCurveTo: record("quadraticCurveTo"),
    arc: record("arc"),
    fill: record("fill"),
    stroke: record("stroke"),
    fillRect: record("fillRect"),
    strokeRect: record("strokeRect"),
    fillText: record("fillText"),
    setLineDash: record("setLineDash"),
    transform: record("transform"),
    roundRect: record("roundRect"),
    clearRect: record("clearRect"),
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "",
    textAlign: "start",
    textBaseline: "alphabetic",
    calls,
  };
  return ctx as unknown as CanvasRenderingContext2D & { calls: typeof calls };
}

/** Two-stroke reference asset for tests. */
function createStrokeData(): CharacterStrokeData {
  const horizontal: ReferenceStroke = {
    index: 0,
    centerline: [
      { x: 0.1, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.5 },
    ],
    startAnchor: { x: 0.1, y: 0.5 },
    endAnchor: { x: 0.9, y: 0.5 },
    directionVerified: true,
    qualityStatus: "VERIFIED",
  };
  const vertical: ReferenceStroke = {
    index: 1,
    centerline: [
      { x: 0.5, y: 0.1 },
      { x: 0.5, y: 0.9 },
    ],
    startAnchor: { x: 0.5, y: 0.1 },
    endAnchor: { x: 0.5, y: 0.9 },
    directionVerified: true,
    qualityStatus: "VERIFIED",
  };
  return {
    characterId: "test-char",
    scriptVariant: "JAPANESE_KANJI",
    writingStandard: "JIS",
    datasetVersion: "v1",
    coordinateSystem: { width: 1024, height: 1024 },
    strokeCount: 2,
    strokes: [horizontal, vertical],
  };
}

describe("gridRenderer", () => {
  it("paints background, border and dashed guidelines", () => {
    const ctx = createMockCtx();
    gridRenderer(ctx, { width: 400, height: 400 });

    const methods = ctx.calls.map((c) => c.method);
    expect(methods).toContain("fillRect");
    expect(methods).toContain("strokeRect");
    expect(methods).toContain("setLineDash");

    // Dashes are set for center cross and diagonals, then reset.
    const dashCalls = ctx.calls.filter((c) => c.method === "setLineDash");
    expect(dashCalls.length).toBeGreaterThanOrEqual(3);
    expect(dashCalls[dashCalls.length - 1]?.args[0]).toEqual([]);
  });

  it("resolves style overrides", () => {
    const ctx = createMockCtx();
    gridRenderer(ctx, {
      width: 100,
      height: 100,
      style: { background: "#000000" },
    });
    // fillRect(x, y, w, h) — the resolved fillStyle carries the override.
    const fill = ctx.calls.find((c) => c.method === "fillRect");
    expect(fill?.args).toEqual([0, 0, 100, 100]);
    expect(ctx.fillStyle).toBe("#000000");
    // Non-overridden fields keep defaults.
    expect(DEFAULT_GRID_STYLE.borderColor).toBe("#d1d5db");
  });
});

describe("characterRenderer", () => {
  it("draws nothing without stroke data", () => {
    const ctx = createMockCtx();
    characterRenderer(ctx, {
      width: 400,
      height: 400,
      strokeData: null,
      mode: "TRACE",
      showGuide: true,
    });
    expect(ctx.calls).toHaveLength(0);
  });

  it("hides the reference in freehand mode without guide", () => {
    const ctx = createMockCtx();
    characterRenderer(ctx, {
      width: 400,
      height: 400,
      strokeData: createStrokeData(),
      mode: "FREEHAND",
      showGuide: false,
    });
    expect(ctx.calls).toHaveLength(0);
  });

  it("strokes centerlines in trace mode", () => {
    const ctx = createMockCtx();
    characterRenderer(ctx, {
      width: 400,
      height: 400,
      strokeData: createStrokeData(),
      mode: "TRACE",
      showGuide: true,
    });
    expect(ctx.calls.filter((c) => c.method === "stroke").length).toBe(2);
  });

  it("reveals only strokes up to the animation index", () => {
    const ctx = createMockCtx();
    characterRenderer(ctx, {
      width: 400,
      height: 400,
      strokeData: createStrokeData(),
      mode: "ANIMATION",
      showGuide: true,
      animation: { currentStrokeIndex: 0, progress: 1 },
    });
    // Only stroke 0 fully drawn; stroke 1 skipped.
    const strokes = ctx.calls.filter((c) => c.method === "stroke");
    expect(strokes.length).toBe(1);
    // Animation markers drawn for the visible stroke.
    expect(ctx.calls.filter((c) => c.method === "fillText").length).toBeGreaterThanOrEqual(1);
  });
});

describe("referenceStrokeRenderer", () => {
  it("highlights stroke k and draws number badges for every stroke", () => {
    const ctx = createMockCtx();
    referenceStrokeRenderer(ctx, {
      width: 400,
      height: 400,
      strokes: createStrokeData().strokes,
      highlightIndex: 1,
    });

    // Two centerlines drawn.
    expect(ctx.calls.filter((c) => c.method === "stroke").length).toBe(2);
    // Anchors for highlighted stroke (2 arcs) + badges for both strokes (2 arcs) = 4 arcs total.
    const arcs = ctx.calls.filter((c) => c.method === "arc");
    expect(arcs.length).toBe(4);
    // Number badges for both strokes: fillText "1" and "2".
    const labels = ctx.calls
      .filter((c) => c.method === "fillText")
      .map((c) => c.args[0]);
    expect(labels).toEqual(["1", "2"]);
  });

  it("omits anchors when no stroke is highlighted", () => {
    const ctx = createMockCtx();
    referenceStrokeRenderer(ctx, {
      width: 400,
      height: 400,
      strokes: createStrokeData().strokes,
      highlightIndex: null,
    });
    // Only badge circles (1 per stroke), no anchor circles.
    const arcs = ctx.calls.filter((c) => c.method === "arc");
    expect(arcs.length).toBe(2);
  });

  it("clamps badge position inside the canvas", () => {
    const ctx = createMockCtx();
    drawStrokeNumberBadge(
      ctx,
      {
        index: 0,
        centerline: [{ x: 0, y: 0 }],
        startAnchor: { x: 0, y: 0 },
        endAnchor: { x: 1, y: 1 },
        directionVerified: false,
        qualityStatus: "UNVERIFIED",
      },
      1,
      400,
      400,
      { background: "#000", textColor: "#fff", fontSize: 14, size: 26 },
    );
    const arc = ctx.calls.find((c) => c.method === "arc");
    const [x, y, r] = arc?.args as [number, number, number];
    expect(x).toBeGreaterThanOrEqual(r);
    expect(y).toBeGreaterThanOrEqual(r);
    expect(x).toBeLessThanOrEqual(400 - r);
    expect(y).toBeLessThanOrEqual(400 - r);
  });

  it("is a no-op with zero strokes", () => {
    const ctx = createMockCtx();
    referenceStrokeRenderer(ctx, {
      width: 400,
      height: 400,
      strokes: [],
    });
    expect(ctx.calls).toHaveLength(0);
  });
});

describe("userStrokeRenderer", () => {
  it("draws completed strokes and the active stroke", () => {
    const ctx = createMockCtx();
    userStrokeRenderer(ctx, {
      width: 400,
      height: 400,
      completedStrokes: [
        {
          id: "s1",
          points: [
            { x: 0.1, y: 0.1, timestamp: 0 },
            { x: 0.5, y: 0.5, timestamp: 10 },
            { x: 0.9, y: 0.2, timestamp: 20 },
          ],
          startedAt: 0,
          endedAt: 20,
        },
      ],
      activeStroke: {
        id: "s2",
        points: [
          { x: 0.2, y: 0.8, timestamp: 30 },
          { x: 0.6, y: 0.7, timestamp: 40 },
        ],
        startedAt: 30,
        endedAt: 40,
      },
    });
    // Two stroke() calls: one completed, one active.
    expect(ctx.calls.filter((c) => c.method === "stroke").length).toBe(2);
  });

  it("renders a single-point stroke as a dot", () => {
    const ctx = createMockCtx();
    userStrokeRenderer(ctx, {
      width: 400,
      height: 400,
      completedStrokes: [
        {
          id: "tap",
          points: [{ x: 0.5, y: 0.5, timestamp: 0 }],
          startedAt: 0,
          endedAt: 0,
        },
      ],
      activeStroke: null,
    });
    expect(ctx.calls.filter((c) => c.method === "arc").length).toBe(1);
    expect(ctx.calls.filter((c) => c.method === "stroke").length).toBe(0);
  });
});

describe("feedbackRenderer", () => {
  const strokeData = createStrokeData();

  function makeFeedback(passed: boolean): FeedbackOverlay {
    const evaluation: StrokeEvaluation = {
      strokeIndex: 0,
      passed,
      score: passed ? 100 : 40,
      errors: passed ? [] : ["END_POINT_MISMATCH", "SHAPE_MISMATCH"],
      metrics: {},
    };
    return {
      evaluations: [evaluation],
      overallPassed: passed,
    };
  }

  it("draws nothing without feedback", () => {
    const ctx = createMockCtx();
    feedbackRenderer(ctx, {
      width: 400,
      height: 400,
      feedback: null,
      strokeData,
    });
    expect(ctx.calls).toHaveLength(0);
  });

  it("draws check markers for passing strokes and cross markers for failing ones", () => {
    const passCtx = createMockCtx();
    feedbackRenderer(passCtx, {
      width: 400,
      height: 400,
      feedback: makeFeedback(true),
      strokeData,
    });

    const failCtx = createMockCtx();
    feedbackRenderer(failCtx, {
      width: 400,
      height: 400,
      feedback: makeFeedback(false),
      strokeData,
    });

    // Both draw a marker circle + white outline stroke + glyph stroke.
    expect(passCtx.calls.filter((c) => c.method === "arc").length).toBeGreaterThan(0);
    expect(failCtx.calls.filter((c) => c.method === "arc").length).toBeGreaterThan(0);

    // Failing glyph uses two lineTo segments for the cross (moveTo x2);
    // passing glyph uses a two-segment check. Both must emit lineTo paths.
    const passLineTos = passCtx.calls.filter((c) => c.method === "lineTo").length;
    const failLineTos = failCtx.calls.filter((c) => c.method === "lineTo").length;
    expect(passLineTos).toBeGreaterThan(0);
    expect(failLineTos).toBeGreaterThan(0);

    // Overall badge text is present (not color-only messaging).
    const passText = passCtx.calls.filter((c) => c.method === "fillText").map((c) => c.args[0]);
    const failText = failCtx.calls.filter((c) => c.method === "fillText").map((c) => c.args[0]);
    expect(passText).toContain("Passed");
    expect(failText).toContain("Needs Improvement");
  });

  it("draws a cross glyph (two segments) for a failed marker", () => {
    const ctx = createMockCtx();
    drawPassFailMarker(
      ctx,
      100,
      100,
      false,
      {
        passTint: "",
        failTint: "",
        passColor: "#0f0",
        failColor: "#f00",
        markerRadius: 11,
        badgeRadius: 10,
        badgeFont: "bold 14px sans-serif",
        badgeHeight: 36,
        badgePadding: 12,
        showOverallBadge: true,
      },
    );
    const lineTos = ctx.calls.filter((c) => c.method === "lineTo");
    // Two moveTo + two lineTo for the X.
    expect(lineTos.length).toBe(2);
    const moveTos = ctx.calls.filter((c) => c.method === "moveTo");
    expect(moveTos.length).toBe(2);
  });
});
