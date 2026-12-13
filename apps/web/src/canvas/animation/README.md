# Canvas Stroke Animation (`apps/web/src/canvas/animation`)

Stroke-order animation for reference characters — PRD section 11.3
(**FR-016 – FR-021**) and Epic **E05-05** (play, pause, replay, speed
control).

## What it does

| Requirement | Behaviour                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| FR-016      | Strokes are drawn in defined `index` order, one after another                                                       |
| FR-017      | A numbered badge marks the stroke currently being drawn                                                             |
| FR-018      | `play()` / `pause()` / `replay()` control the sequence                                                              |
| FR-019      | `setSpeed(0.5 \| 1 \| 2)` multiplies playback rate                                                                  |
| FR-020      | Missing / invalid stroke data reports `dataAvailability: "missing"` so the UI can show a fallback                   |
| FR-021      | Every stroke carries `directionTrust: "verified" \| "approximate"`; unverified data is never labelled authoritative |
| Section 13  | `prefers-reduced-motion: reduce` renders all strokes fully drawn, with no animation loop                            |

## Files

| File                    | Role                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `types.ts`              | Public state, speed, status and controller contracts                                  |
| `prepare.ts`            | Arc-length preparation of centerlines (cumulative lengths, duration, direction trust) |
| `renderer.ts`           | Pure canvas painting: progressive centerlines + stroke-number badge                   |
| `controller.ts`         | Framework-agnostic `StrokeAnimationController` (rAF loop, controls, reduced-motion)   |
| `useStrokeAnimation.ts` | React hook binding the controller to component state                                  |
| `index.ts`              | Barrel export                                                                         |

## Usage

```tsx
"use client";

import {
  useStrokeAnimation,
  renderStrokeAnimation,
  DEFAULT_ANIMATION_STYLE,
} from "@/canvas/animation";

export function StrokeAnimationCanvas({ strokeData }) {
  const { state, play, pause, replay, setSpeed, isDataMissing } =
    useStrokeAnimation({ strokeData });

  if (isDataMissing) {
    // FR-020: graceful fallback when stroke assets are unavailable.
    return <p>Stroke animation is not available for this character yet.</p>;
  }

  return (
    <div>
      <canvas
        ref={(canvas) => {
          if (!canvas) return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          const dpr = window.devicePixelRatio || 1;
          // ... size the canvas, then:
          renderStrokeAnimation({
            ctx,
            model: /* from controller.getModel() */,
            currentStrokeIndex: state.currentStrokeIndex,
            strokeProgress: state.strokeProgress,
            width: canvas.width / dpr,
            height: canvas.height / dpr,
            devicePixelRatio: dpr,
            renderCompleted: state.isReducedMotion,
          });
        }}
      />
      <button onClick={play}>Play</button>
      <button onClick={pause}>Pause</button>
      <button onClick={replay}>Replay</button>
      <button onClick={() => setSpeed(0.5)}>0.5x</button>
      <button onClick={() => setSpeed(1)}>1x</button>
      <button onClick={() => setSpeed(2)}>2x</button>
      <p aria-live="polite">
        Stroke {state.displayStrokeNumber} / {state.strokeCount}
      </p>
    </div>
  );
}
```

## Design notes

- **Normalized coordinates.** All geometry uses the 0..1 space from
  `packages/shared` (`NormalizedPoint`). The renderer maps to CSS pixels
  using the canvas size and device pixel ratio.
- **Prepared once, interpolated per frame.** `prepareStrokeAnimation`
  computes cumulative arc lengths and durations up front; the controller
  only advances `strokeProgress` in [0, 1].
- **Reduced motion.** When the media query matches, the controller skips
  the rAF loop and reports `status: "reduced-motion"` with every stroke
  fully drawn (`strokeProgress: 1`, `renderCompleted: true`).
- **Direction trust (FR-021).** A stroke is `verified` only when
  `directionVerified && qualityStatus === "VERIFIED"`. Anything else is
  `approximate` and must not be presented as authoritative.
- **No React state for frame data.** The controller owns the high-frequency
  loop; the hook mirrors published snapshots via `useSyncExternalStore`-style
  subscription so React only re-renders on meaningful changes.

## Accessibility

- Controls are plain buttons; wire them to keyboard handlers in the host
  component (section 13 requires keyboard-accessible play/pause/replay).
- Announce the current stroke with an `aria-live="polite"` region
  (`displayStrokeNumber` / `strokeCount`).
- When `hasUnverifiedDirection` is true, add a visible note that direction
  data is approximate (FR-021) — do not rely on colour alone.
