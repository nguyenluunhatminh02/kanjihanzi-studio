/**
 * Stroke preview canvas with animation (PRD 16.7, 21.4).
 * Renders centerlines with stroke numbers and plays animation.
 */
'use client';

import { useRef, useEffect, useState } from 'react';
import { useStrokeAnimation } from '@/canvas/animation/useStrokeAnimation';
import { renderStrokeAnimation } from '@/canvas/animation/renderer';
import { prepareStrokeAnimation } from '@/canvas/animation/prepare';
import type { CharacterStrokeData, ReferenceStroke } from '@kanjihanzi/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface StrokePreviewCanvasProps {
  strokeData: CharacterStrokeData | null;
  glyph?: string;
}

export function StrokePreviewCanvas({ strokeData, glyph }: StrokePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 400, height: 400 });

  const { state, play, pause, replay, toggle, isDataMissing } = useStrokeAnimation({
    strokeData: strokeData,
    autoPlay: false,
  });

  // Resize canvas to fit container
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const size = Math.min(rect.width, 500);
        setCanvasSize({ width: size, height: size });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Render animation frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !strokeData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasSize.width * dpr;
    canvas.height = canvasSize.height * dpr;
    ctx.scale(dpr, dpr);

    // Prepare animation model
    const { model } = prepareStrokeAnimation(strokeData, {});

    // Render current frame
    renderStrokeAnimation({
      ctx,
      model,
      currentStrokeIndex: state.currentStrokeIndex,
      strokeProgress: state.strokeProgress,
      width: canvasSize.width,
      height: canvasSize.height,
      devicePixelRatio: dpr,
      renderCompleted: state.status === 'completed',
    });
  }, [strokeData, state, canvasSize]);

  if (isDataMissing || !strokeData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Stroke Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex aspect-square items-center justify-center rounded-lg border-2 border-dashed bg-muted/30">
            <p className="text-sm text-muted-foreground">No stroke data available</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            Stroke Preview
            {glyph && <span className="text-2xl">{glyph}</span>}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={state.directionTrust === 'verified' ? 'success' : 'warning'}>
              {state.directionTrust === 'verified' ? 'Verified' : 'Unverified'}
            </Badge>
            <Badge variant="secondary">{strokeData.strokes.length} strokes</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div ref={containerRef} className="flex justify-center">
          <canvas
            ref={canvasRef}
            style={{
              width: canvasSize.width,
              height: canvasSize.height,
            }}
            className="rounded-lg border bg-background"
          />
        </div>

        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggle}
            disabled={state.status === 'unavailable'}
          >
            {state.status === 'playing' ? 'Pause' : 'Play'}
          </Button>
          <Button variant="outline" size="sm" onClick={replay}>
            Replay
          </Button>
        </div>

        <div className="text-center text-xs text-muted-foreground">
          {state.status === 'playing' && (
            <span>
              Drawing stroke {state.displayStrokeNumber} of {state.strokeCount}
            </span>
          )}
          {state.status === 'completed' && <span>Animation complete</span>}
          {state.status === 'paused' && <span>Paused</span>}
          {state.status === 'idle' && <span>Ready to play</span>}
        </div>
      </CardContent>
    </Card>
  );
}
