/**
 * Unit tests for review feature helpers (utils + analytics safety).
 * Vitest runs in the node environment, so analytics must be a safe no-op
 * without a `window` object.
 */

import { describe, expect, it } from "vitest";
import {
  trackReviewEvent,
  trackReviewStarted,
  trackReviewCompleted,
} from "./analytics";
import { formatDueAt, formatMeanings, languageLabel } from "./utils";
import { REVIEW_OUTCOME_OPTIONS, SUGGESTED_ACTION_LABELS } from "./types";

describe("formatDueAt", () => {
  const now = Date.parse("2026-01-10T12:00:00.000Z");

  it("formats past times as relative past", () => {
    expect(formatDueAt("2026-01-10T10:00:00.000Z", now)).toBe("2 hours ago");
  });

  it("formats future times as relative future", () => {
    expect(formatDueAt("2026-01-11T12:00:00.000Z", now)).toBe("tomorrow");
  });

  it("formats minutes granularity", () => {
    expect(formatDueAt("2026-01-10T11:30:00.000Z", now)).toBe(
      "30 minutes ago",
    );
  });

  it("returns unknown for invalid input", () => {
    expect(formatDueAt("not-a-date", now)).toBe("unknown");
  });
});

describe("formatMeanings", () => {
  it("joins meanings with a cap", () => {
    expect(formatMeanings(["one", "two", "three", "four"], 3)).toBe(
      "one, two, three +1 more",
    );
  });

  it("handles empty lists", () => {
    expect(formatMeanings([])).toBe("No meaning listed");
  });
});

describe("languageLabel", () => {
  it("maps language codes", () => {
    expect(languageLabel("ja")).toBe("Japanese");
    expect(languageLabel("zh")).toBe("Chinese");
  });
});

describe("review constants", () => {
  it("exposes all four PRD 24.3 outcomes", () => {
    expect(REVIEW_OUTCOME_OPTIONS.map((o) => o.outcome)).toEqual([
      "FAILED",
      "DIFFICULT",
      "GOOD",
      "EASY",
    ]);
  });

  it("labels every suggested action", () => {
    expect(Object.keys(SUGGESTED_ACTION_LABELS).sort()).toEqual([
      "FOCUS_MISTAKES",
      "PRACTICE",
      "REVIEW",
    ]);
  });
});

describe("analytics", () => {
  it("is a safe no-op without a window (SSR / node)", () => {
    expect(() => trackReviewEvent("review_started", { queueSize: 1 })).not.toThrow();
    expect(() => trackReviewStarted({ queueSize: 2 })).not.toThrow();
    expect(() =>
      trackReviewCompleted({ characterId: "c1", outcome: "GOOD" }),
    ).not.toThrow();
  });
});
