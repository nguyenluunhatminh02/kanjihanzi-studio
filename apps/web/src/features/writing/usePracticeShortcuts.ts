"use client";

/**
 * Keyboard shortcuts for the writing practice workspace (PRD 13:
 * "Provide keyboard-accessible controls for play, pause, replay, undo,
 * clear and submit").
 *
 * Shortcuts (ignored while focus is in a text field):
 *   H     Show / hide hint
 *   R     Replay stroke animation
 *   U     Undo last stroke
 *   C     Clear all strokes
 *   Enter Submit (drawing phase) or Retry (result phase)
 *   1     Trace mode
 *   2     Freehand mode
 */

import { useEffect, useRef } from "react";

export interface PracticeShortcutHandlers {
  onShowHint: () => void;
  onReplay: () => void;
  onUndo: () => void;
  onClear: () => void;
  onSubmit: () => void;
  onRetry: () => void;
  onModeTrace: () => void;
  onModeFreehand: () => void;
  /** When false, only Enter→Retry stays active (result phase). */
  drawingActive: boolean;
  /** When false, Enter does nothing (result phase uses onRetry). */
  canSubmit: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Bind practice keyboard shortcuts for the lifetime of the workspace.
 * Handlers are read from a ref so the effect does not re-bind on every
 * keystroke-driven state change.
 */
export function usePracticeShortcuts(handlers: PracticeShortcutHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      const h = handlersRef.current;
      const key = event.key;

      if (key === "Enter") {
        if (h.drawingActive && h.canSubmit) {
          event.preventDefault();
          h.onSubmit();
        } else if (!h.drawingActive) {
          event.preventDefault();
          h.onRetry();
        }
        return;
      }

      // Mode / tool shortcuts only apply while drawing.
      if (!h.drawingActive) return;

      switch (key.toLowerCase()) {
        case "h":
          event.preventDefault();
          h.onShowHint();
          break;
        case "r":
          event.preventDefault();
          h.onReplay();
          break;
        case "u":
          event.preventDefault();
          h.onUndo();
          break;
        case "c":
          event.preventDefault();
          h.onClear();
          break;
        case "1":
          event.preventDefault();
          h.onModeTrace();
          break;
        case "2":
          event.preventDefault();
          h.onModeFreehand();
          break;
        default:
          break;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
