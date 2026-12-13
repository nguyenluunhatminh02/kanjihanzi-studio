/**
 * Unit tests for InputController (PRD sections 16.4-16.6).
 *
 * Run with: npx vitest InputController.test.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { InputController } from "./InputController";
import type { UserStroke } from "@kanjihanzi/shared";

/**
 * Create a mock HTMLElement with getBoundingClientRect and pointer capture methods.
 */
function createMockElement(width = 400, height = 400): HTMLElement {
  const element = document.createElement("div");

  // Mock getBoundingClientRect
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  // Mock pointer capture methods
  vi.spyOn(element, "setPointerCapture").mockImplementation(() => {});
  vi.spyOn(element, "releasePointerCapture").mockImplementation(() => {});
  vi.spyOn(element, "hasPointerCapture").mockReturnValue(true);

  return element;
}

/**
 * Create a mock PointerEvent.
 */
function createPointerEvent(
  type: string,
  clientX: number,
  clientY: number,
  options: Partial<PointerEvent> = {},
): PointerEvent {
  return new PointerEvent(type, {
    clientX,
    clientY,
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    buttons: 1,
    pressure: 0.5,
    ...options,
  });
}

describe("InputController", () => {
  let element: HTMLElement;
  let controller: InputController;

  beforeEach(() => {
    element = createMockElement();
  });

  afterEach(() => {
    controller?.destroy();
  });

  describe("stroke collection", () => {
    it("should collect a valid stroke with sufficient points and distance", () => {
      const onStrokeEnd = vi.fn();
      controller = new InputController(element, { onStrokeEnd });

      // Simulate pointerdown at (50, 50)
      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));

      // Simulate pointermove events
      element.dispatchEvent(createPointerEvent("pointermove", 100, 100));
      element.dispatchEvent(createPointerEvent("pointermove", 150, 150));
      element.dispatchEvent(createPointerEvent("pointermove", 200, 200));

      // Simulate pointerup
      element.dispatchEvent(createPointerEvent("pointerup", 200, 200));

      expect(onStrokeEnd).toHaveBeenCalledTimes(1);
      const stroke: UserStroke = onStrokeEnd.mock.calls[0][0];
      expect(stroke.points.length).toBe(4);
      expect(stroke.points[0].x).toBeCloseTo(0.125, 2); // 50/400
      expect(stroke.points[0].y).toBeCloseTo(0.125, 2);
    });

    it("should reject strokes with too few points", () => {
      const onStrokeEnd = vi.fn();
      const onStrokeCancel = vi.fn();
      controller = new InputController(element, {
        onStrokeEnd,
        onStrokeCancel,
        minPoints: 3,
      });

      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
      element.dispatchEvent(createPointerEvent("pointermove", 60, 60));
      element.dispatchEvent(createPointerEvent("pointerup", 60, 60));

      expect(onStrokeEnd).not.toHaveBeenCalled();
      expect(onStrokeCancel).toHaveBeenCalledTimes(1);
    });

    it("should reject taps (strokes with insufficient distance)", () => {
      const onStrokeEnd = vi.fn();
      const onStrokeCancel = vi.fn();
      controller = new InputController(element, {
        onStrokeEnd,
        onStrokeCancel,
        minDistance: 0.05,
      });

      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
      element.dispatchEvent(createPointerEvent("pointermove", 51, 51));
      element.dispatchEvent(createPointerEvent("pointermove", 52, 52));
      element.dispatchEvent(createPointerEvent("pointerup", 52, 52));

      expect(onStrokeEnd).not.toHaveBeenCalled();
      expect(onStrokeCancel).toHaveBeenCalledTimes(1);
    });

    it("should capture pressure when available", () => {
      const onStrokeEnd = vi.fn();
      controller = new InputController(element, { onStrokeEnd });

      element.dispatchEvent(
        createPointerEvent("pointerdown", 50, 50, { pressure: 0.8 }),
      );
      element.dispatchEvent(
        createPointerEvent("pointermove", 100, 100, { pressure: 0.6 }),
      );
      element.dispatchEvent(
        createPointerEvent("pointermove", 150, 150, { pressure: 0.4 }),
      );
      element.dispatchEvent(createPointerEvent("pointerup", 150, 150));

      const stroke: UserStroke = onStrokeEnd.mock.calls[0][0];
      // jsdom stores pressure as float32, so compare with tolerance.
      expect(stroke.points[0].pressure).toBeCloseTo(0.8, 5);
      expect(stroke.points[1].pressure).toBeCloseTo(0.6, 5);
      expect(stroke.points[2].pressure).toBeCloseTo(0.4, 5);
    });

    it("should handle pointercancel by discarding the stroke", () => {
      const onStrokeEnd = vi.fn();
      const onStrokeCancel = vi.fn();
      controller = new InputController(element, {
        onStrokeEnd,
        onStrokeCancel,
      });

      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
      element.dispatchEvent(createPointerEvent("pointermove", 100, 100));
      element.dispatchEvent(createPointerEvent("pointercancel", 100, 100));

      expect(onStrokeEnd).not.toHaveBeenCalled();
      expect(onStrokeCancel).toHaveBeenCalledTimes(1);
      expect(controller.isActive()).toBe(false);
    });
  });

  describe("undo and clear", () => {
    it("should undo the last completed stroke", () => {
      const onStrokesChange = vi.fn();
      controller = new InputController(element, { onStrokesChange });

      // Draw first stroke
      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
      element.dispatchEvent(createPointerEvent("pointermove", 100, 100));
      element.dispatchEvent(createPointerEvent("pointermove", 150, 150));
      element.dispatchEvent(createPointerEvent("pointerup", 150, 150));

      expect(controller.getCompletedStrokes().length).toBe(1);

      // Draw second stroke
      element.dispatchEvent(createPointerEvent("pointerdown", 200, 200));
      element.dispatchEvent(createPointerEvent("pointermove", 250, 250));
      element.dispatchEvent(createPointerEvent("pointermove", 300, 300));
      element.dispatchEvent(createPointerEvent("pointerup", 300, 300));

      expect(controller.getCompletedStrokes().length).toBe(2);

      // Undo
      controller.undo();
      expect(controller.getCompletedStrokes().length).toBe(1);
      expect(onStrokesChange).toHaveBeenCalledTimes(3); // 2 strokes + 1 undo
    });

    it("should clear all completed strokes", () => {
      const onStrokesChange = vi.fn();
      controller = new InputController(element, { onStrokesChange });

      // Draw multiple strokes
      for (let i = 0; i < 3; i++) {
        element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
        element.dispatchEvent(createPointerEvent("pointermove", 100, 100));
        element.dispatchEvent(createPointerEvent("pointermove", 150, 150));
        element.dispatchEvent(createPointerEvent("pointerup", 150, 150));
      }

      expect(controller.getCompletedStrokes().length).toBe(3);

      controller.clear();
      expect(controller.getCompletedStrokes().length).toBe(0);
    });

    it("should not emit onStrokesChange when undoing with no strokes", () => {
      const onStrokesChange = vi.fn();
      controller = new InputController(element, { onStrokesChange });

      controller.undo();
      expect(onStrokesChange).not.toHaveBeenCalled();
    });

    it("should not emit onStrokesChange when clearing with no strokes", () => {
      const onStrokesChange = vi.fn();
      controller = new InputController(element, { onStrokesChange });

      controller.clear();
      expect(onStrokesChange).not.toHaveBeenCalled();
    });
  });

  describe("state management", () => {
    it("should track active state correctly", () => {
      controller = new InputController(element);

      expect(controller.isActive()).toBe(false);

      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));
      expect(controller.isActive()).toBe(true);
      expect(controller.getActiveStroke()).not.toBeNull();

      element.dispatchEvent(createPointerEvent("pointermove", 100, 100));
      element.dispatchEvent(createPointerEvent("pointermove", 150, 150));
      element.dispatchEvent(createPointerEvent("pointerup", 150, 150));

      expect(controller.isActive()).toBe(false);
      expect(controller.getActiveStroke()).toBeNull();
    });

    it("should ignore non-primary button clicks", () => {
      const onStrokeStart = vi.fn();
      controller = new InputController(element, { onStrokeStart });

      element.dispatchEvent(
        createPointerEvent("pointerdown", 50, 50, { button: 2 }), // Right click
      );

      expect(onStrokeStart).not.toHaveBeenCalled();
      expect(controller.isActive()).toBe(false);
    });

    it("should ignore events from different pointers", () => {
      const onStrokeMove = vi.fn();
      controller = new InputController(element, { onStrokeMove });

      element.dispatchEvent(createPointerEvent("pointerdown", 50, 50));

      // Move from different pointer ID
      element.dispatchEvent(
        createPointerEvent("pointermove", 100, 100, { pointerId: 2 }),
      );

      expect(onStrokeMove).not.toHaveBeenCalled();
    });
  });

  describe("coordinate normalization", () => {
    it("should normalize coordinates to 0..1 range", () => {
      const onStrokeEnd = vi.fn();
      controller = new InputController(element, { onStrokeEnd });

      // Element is 400x400
      element.dispatchEvent(createPointerEvent("pointerdown", 0, 0));
      element.dispatchEvent(createPointerEvent("pointermove", 200, 200));
      element.dispatchEvent(createPointerEvent("pointermove", 400, 400));
      element.dispatchEvent(createPointerEvent("pointerup", 400, 400));

      const stroke: UserStroke = onStrokeEnd.mock.calls[0][0];
      expect(stroke.points[0].x).toBe(0);
      expect(stroke.points[0].y).toBe(0);
      expect(stroke.points[1].x).toBe(0.5);
      expect(stroke.points[1].y).toBe(0.5);
      expect(stroke.points[2].x).toBe(1);
      expect(stroke.points[2].y).toBe(1);
    });

    it("should clamp coordinates outside the element", () => {
      const onStrokeEnd = vi.fn();
      controller = new InputController(element, { onStrokeEnd });

      element.dispatchEvent(createPointerEvent("pointerdown", -50, -50));
      element.dispatchEvent(createPointerEvent("pointermove", 500, 500));
      element.dispatchEvent(createPointerEvent("pointermove", 200, 200));
      element.dispatchEvent(createPointerEvent("pointerup", 200, 200));

      const stroke: UserStroke = onStrokeEnd.mock.calls[0][0];
      expect(stroke.points[0].x).toBe(0);
      expect(stroke.points[0].y).toBe(0);
      expect(stroke.points[1].x).toBe(1);
      expect(stroke.points[1].y).toBe(1);
    });
  });

  describe("cleanup", () => {
    it("should remove event listeners on destroy", () => {
      controller = new InputController(element);

      const removeEventListenerSpy = vi.spyOn(element, "removeEventListener");

      controller.destroy();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "pointerdown",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "pointermove",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "pointerup",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "pointercancel",
        expect.any(Function),
      );
    });
  });
});
