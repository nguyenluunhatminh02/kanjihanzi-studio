'use client';

/**
 * Stroke instruction panel for sentence practice workspace.
 * Shows current stroke guidance: stroke number, start/end hints from reference
 * stroke anchors, and directional arrow text when available.
 */

import type { CharacterStrokeData } from '@kanjihanzi/shared';

export interface StrokeInstructionProps {
  strokeData: CharacterStrokeData | null;
  currentStrokeIndex: number;
}

/**
 * Get directional arrow text from stroke start/end anchors.
 * Returns a simple arrow description based on the vector direction.
 */
function getDirectionArrow(
  startAnchor: { x: number; y: number } | undefined,
  endAnchor: { x: number; y: number } | undefined,
): string | null {
  if (!startAnchor || !endAnchor) return null;

  const dx = endAnchor.x - startAnchor.x;
  const dy = endAnchor.y - startAnchor.y;

  // Determine primary direction
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (absDx < 0.05 && absDy < 0.05) return '→'; // Very short, default right

  if (absDx > absDy) {
    return dx > 0 ? '→' : '←';
  } else {
    return dy > 0 ? '↓' : '↑';
  }
}

export function StrokeInstruction({ strokeData, currentStrokeIndex }: StrokeInstructionProps) {
  if (!strokeData || strokeData.strokes.length === 0) {
    return null;
  }

  const stroke = strokeData.strokes[currentStrokeIndex];
  if (!stroke) return null;

  const directionArrow = getDirectionArrow(stroke.startAnchor, stroke.endAnchor);
  const totalStrokes = strokeData.strokes.length;

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-muted-foreground">Stroke</span>
        <span className="text-lg font-semibold tabular-nums">
          {currentStrokeIndex + 1} / {totalStrokes}
        </span>
      </div>

      <div className="space-y-2 text-sm">
        {stroke.startAnchor && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Start:</span>
            <span className="font-mono text-xs">
              ({stroke.startAnchor.x.toFixed(2)}, {stroke.startAnchor.y.toFixed(2)})
            </span>
          </div>
        )}

        {stroke.endAnchor && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">End:</span>
            <span className="font-mono text-xs">
              ({stroke.endAnchor.x.toFixed(2)}, {stroke.endAnchor.y.toFixed(2)})
            </span>
          </div>
        )}

        {directionArrow && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Direction:</span>
            <span className="text-2xl" aria-label={`Direction: ${directionArrow}`}>
              {directionArrow}
            </span>
          </div>
        )}

        {stroke.directionVerified && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500" />
            <span>Direction verified</span>
          </div>
        )}
      </div>
    </div>
  );
}
