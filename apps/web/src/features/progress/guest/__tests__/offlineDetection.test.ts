/**
 * Unit tests for offline detection utilities (PRD section 23.4).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isOnline, isOffline, waitForOnline, onConnectivityChange } from "../offlineDetection";

describe("offlineDetection", () => {
  beforeEach(() => {
    // Mock navigator
    vi.stubGlobal("navigator", { onLine: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("isOnline", () => {
    it("returns true when navigator.onLine is true", () => {
      vi.stubGlobal("navigator", { onLine: true });
      expect(isOnline()).toBe(true);
    });

    it("returns false when navigator.onLine is false", () => {
      vi.stubGlobal("navigator", { onLine: false });
      expect(isOnline()).toBe(false);
    });

    it("returns true when navigator is undefined", () => {
      vi.stubGlobal("navigator", undefined);
      expect(isOnline()).toBe(true);
    });
  });

  describe("isOffline", () => {
    it("returns false when online", () => {
      vi.stubGlobal("navigator", { onLine: true });
      expect(isOffline()).toBe(false);
    });

    it("returns true when offline", () => {
      vi.stubGlobal("navigator", { onLine: false });
      expect(isOffline()).toBe(true);
    });
  });

  describe("waitForOnline", () => {
    it("resolves immediately when already online", async () => {
      vi.stubGlobal("navigator", { onLine: true });

      const start = Date.now();
      await waitForOnline();
      const elapsed = Date.now() - start;

      expect(elapsed).toBeLessThan(50);
    });

    it("resolves when online event fires", async () => {
      vi.stubGlobal("navigator", { onLine: false });

      const addEventListenerSpy = vi.fn();
      const removeEventListenerSpy = vi.fn();

      vi.stubGlobal("window", {
        addEventListener: addEventListenerSpy,
        removeEventListener: removeEventListenerSpy,
      });

      const promise = waitForOnline();

      // Simulate online event
      const onlineHandler = addEventListenerSpy.mock.calls.find(
        (call) => call[0] === "online"
      )?.[1];
      if (onlineHandler) {
        onlineHandler();
      }

      await promise;
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "online",
        onlineHandler
      );
    });
  });

  describe("onConnectivityChange", () => {
    it("registers and unregisters listeners", () => {
      const addEventListenerSpy = vi.fn();
      const removeEventListenerSpy = vi.fn();

      vi.stubGlobal("window", {
        addEventListener: addEventListenerSpy,
        removeEventListener: removeEventListenerSpy,
      });

      const unsubscribe = onConnectivityChange(() => {});

      expect(addEventListenerSpy).toHaveBeenCalledWith("online", expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith("offline", expect.any(Function));

      unsubscribe();

      expect(removeEventListenerSpy).toHaveBeenCalledWith("online", expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith("offline", expect.any(Function));
    });

    it("calls callback with true on online event", () => {
      const callback = vi.fn();
      let onlineHandler: () => void = () => {};

      vi.stubGlobal("window", {
        addEventListener: vi.fn((event: string, handler: () => void) => {
          if (event === "online") {
            onlineHandler = handler;
          }
        }),
        removeEventListener: vi.fn(),
      });

      onConnectivityChange(callback);
      onlineHandler();

      expect(callback).toHaveBeenCalledWith(true);
    });

    it("calls callback with false on offline event", () => {
      const callback = vi.fn();
      let offlineHandler: () => void = () => {};

      vi.stubGlobal("window", {
        addEventListener: vi.fn((event: string, handler: () => void) => {
          if (event === "offline") {
            offlineHandler = handler;
          }
        }),
        removeEventListener: vi.fn(),
      });

      onConnectivityChange(callback);
      offlineHandler();

      expect(callback).toHaveBeenCalledWith(false);
    });
  });
});
