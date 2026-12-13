'use client';

/**
 * HanziWriterAnimation — polished stroke-order animation using hanzi-writer.
 *
 * Replaces the custom polyline renderer for mode === 'ANIMATION'. Renders
 * filled-outline strokes revealed progressively along the median (the
 * industry-standard look used by mainstream kanji/hanzi learning apps).
 *
 * Data: glyph JSON is served from /hanzi-data/{glyph}.json (copied from
 * hanzi-writer-data for ZH and @k1low/hanzi-writer-data-jp for JA by
 * scripts/copy-hanzi-data.mjs). No network CDN, no bundling of 6k+ files.
 *
 * Imperative controls use CustomEvents on the container
 * (canvas:play | canvas:pause | canvas:replay) so PracticeWorkspace's
 * existing contract keeps working.
 */

import { useEffect, useImperativeHandle, useRef, forwardRef, useCallback } from 'react';
import type { ScriptVariant } from '@kanjihanzi/shared';
import HanziWriter from 'hanzi-writer';
import type { CharacterJson } from 'hanzi-writer';

export interface HanziWriterAnimationHandle {
  play(): void;
  pause(): void;
  replay(): void;
}

export interface HanziWriterAnimationProps {
  glyph: string;
  scriptVariant: ScriptVariant | string;
  width: number;
  height: number;
  autoPlay?: boolean;
  className?: string;
  onReady?: () => void;
}

/** In-memory cache for character JSON — avoids refetch when switching characters. */
const charDataCache = new Map<string, Promise<CharacterJson>>();

/** Fetch character JSON from the local public copy. */
async function loadCharData(char: string): Promise<CharacterJson> {
  const cached = charDataCache.get(char);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(`/hanzi-data/${encodeURIComponent(char)}.json`);
    if (!res.ok) {
      throw new Error(`hanzi-writer data not found for "${char}" (${res.status})`);
    }
    return (await res.json()) as CharacterJson;
  })();

  charDataCache.set(char, promise);
  return promise;
}

export const HanziWriterAnimation = forwardRef<
  HanziWriterAnimationHandle,
  HanziWriterAnimationProps
>(function HanziWriterAnimation(
  { glyph, scriptVariant, width, height, autoPlay = true, className, onReady },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<InstanceType<typeof HanziWriter> | null>(null);

  const play = useCallback(() => {
    const w = writerRef.current;
    if (!w) return;
    w.resumeAnimation().catch(() => {
      void w.animateCharacter();
    });
  }, []);

  const pause = useCallback(() => {
    void writerRef.current?.pauseAnimation();
  }, []);

  const replay = useCallback(() => {
    const w = writerRef.current;
    if (!w) return;
    void w.animateCharacter();
  }, []);

  useImperativeHandle(ref, () => ({ play, pause, replay }), [play, pause, replay]);

  // Create / recreate the writer when glyph or size changes.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !glyph || width <= 0 || height <= 0) return;

    // Clear previous SVG children (hanzi-writer has no destroy()).
    while (el.firstChild) el.removeChild(el.firstChild);

    const size = Math.floor(Math.min(width, height));
    const writer = HanziWriter.create(el, glyph, {
      width: size,
      height: size,
      padding: Math.max(4, Math.round(size * 0.06)),
      showOutline: true,
      showCharacter: true,
      renderer: 'svg',
      strokeColor: '#1f2937',
      outlineColor: '#d1d5db',
      radicalColor: null,
      strokeAnimationSpeed: 1,
      strokeFadeDuration: 400,
      delayBetweenStrokes: 300,
      delayBetweenLoops: 2000,
      strokeWidth: 3,
      outlineWidth: 2,
      charDataLoader: (_char, onComplete, onError) => {
        loadCharData(_char)
          .then((data) => onComplete(data))
          .catch((err) => onError(err));
      },
      onLoadCharDataError: (err) => {
        // eslint-disable-next-line no-console
        console.warn('[hanzi-writer] load error:', glyph, err);
      },
    });

    writerRef.current = writer;
    onReady?.();

    if (autoPlay) {
      void writer.animateCharacter();
    }

    return () => {
      while (el.firstChild) el.removeChild(el.firstChild);
      writerRef.current = null;
    };
  }, [glyph, scriptVariant, width, height, autoPlay, onReady]);

  // Wire CustomEvents (bubbled from PracticeWorkspace's data-canvas-root).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onPlay = () => play();
    const onPause = () => pause();
    const onReplay = () => replay();

    // Listen on parent too: workspace dispatches on [data-canvas-root].
    const parent = el.closest('[data-canvas-root]') ?? el.parentElement;
    parent?.addEventListener('canvas:play', onPlay);
    parent?.addEventListener('canvas:pause', onPause);
    parent?.addEventListener('canvas:replay', onReplay);
    el.addEventListener('canvas:play', onPlay);
    el.addEventListener('canvas:pause', onPause);
    el.addEventListener('canvas:replay', onReplay);

    return () => {
      parent?.removeEventListener('canvas:play', onPlay);
      parent?.removeEventListener('canvas:pause', onPause);
      parent?.removeEventListener('canvas:replay', onReplay);
      el.removeEventListener('canvas:play', onPlay);
      el.removeEventListener('canvas:pause', onPause);
      el.removeEventListener('canvas:replay', onReplay);
    };
  }, [play, pause, replay]);

  return (
    <div
      ref={containerRef}
      className={className}
      data-hanzi-writer=""
      aria-label={`Stroke order animation for character ${glyph}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    />
  );
});

export default HanziWriterAnimation;
