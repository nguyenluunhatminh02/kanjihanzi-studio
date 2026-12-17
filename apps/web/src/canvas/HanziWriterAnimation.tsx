'use client';

/**
 * HanziWriterAnimation — polished stroke-order animation using hanzi-writer.
 *
 * Replaces the custom polyline renderer for mode === 'ANIMATION'. Renders
 * filled-outline strokes revealed progressively along the median (the
 * industry-standard look used by mainstream kanji/hanzi learning apps).
 *
 * Data: glyph JSON is served from /hanzi-data/{scriptVariant}/{glyph}.json
 * (copied per script variant by scripts/copy-hanzi-data.mjs) so Simplified /
 * Traditional / Japanese standards never overwrite each other. No network CDN,
 * no bundling of 6k+ files.
 *
 * Sizing: self-measures the container via ResizeObserver and renders a square
 * of min(containerWidth, maxWidth) — never a fixed 480×480 that can overflow
 * on narrow viewports (F-09).
 *
 * Imperative controls use CustomEvents on the container
 * (canvas:play | canvas:pause | canvas:replay) so PracticeWorkspace's
 * existing contract keeps working.
 */

import { useEffect, useImperativeHandle, useRef, forwardRef, useCallback, useState } from 'react';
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
  /** Optional max square size in px (default 480). Container self-measure may yield less. */
  width?: number;
  height?: number;
  autoPlay?: boolean;
  className?: string;
  onReady?: () => void;
}

/** Load lifecycle exposed via data-load-state for tests / E2E. */
export type HanziCharDataState = 'loading' | 'ready' | 'failed';

const DEFAULT_MAX_SIZE = 480;

/** In-memory cache keyed by {scriptVariant}:{glyph} — avoids refetch and cross-variant collision. */
const charDataCache = new Map<string, Promise<CharacterJson>>();

/** Throttle identical 404 warnings so a missing glyph does not spam the console. */
const lastWarnAt = new Map<string, number>();
const WARN_THROTTLE_MS = 5_000;

function warnLoadError(scriptVariant: string, glyph: string, err: unknown): void {
  const key = `${scriptVariant}:${glyph}`;
  const now = Date.now();
  const last = lastWarnAt.get(key) ?? 0;
  if (now - last < WARN_THROTTLE_MS) return;
  lastWarnAt.set(key, now);
  // eslint-disable-next-line no-console
  console.warn('[hanzi-writer] load error:', scriptVariant, glyph, err);
}

/** Stable cache key: same glyph under two script variants must be two entries (F-04). */
export function charDataCacheKey(scriptVariant: string, glyph: string): string {
  return `${scriptVariant}:${glyph}`;
}

/** Public asset URL includes the scriptVariant segment (F-04). */
export function hanziDataUrl(scriptVariant: string, glyph: string): string {
  return `/hanzi-data/${encodeURIComponent(scriptVariant)}/${encodeURIComponent(glyph)}.json`;
}

/** Fetch character JSON from the local per-variant public copy. */
export async function loadCharData(scriptVariant: string, glyph: string): Promise<CharacterJson> {
  const key = charDataCacheKey(scriptVariant, glyph);
  const cached = charDataCache.get(key);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(hanziDataUrl(scriptVariant, glyph));
    if (!res.ok) {
      throw new Error(
        `hanzi-writer data not found for "${scriptVariant}/${glyph}" (${res.status})`,
      );
    }
    return (await res.json()) as CharacterJson;
  })();

  charDataCache.set(key, promise);
  // Evict rejected promises so the next call can retry (F-04/F-11).
  void promise.catch(() => {
    if (charDataCache.get(key) === promise) {
      charDataCache.delete(key);
    }
  });
  return promise;
}

/** Clear the char-data cache (tests / hot reload). */
export function clearCharDataCache(): void {
  charDataCache.clear();
}

/** Current cache entry count (tests / debugging). */
export function getCharDataCacheSize(): number {
  return charDataCache.size;
}

export const HanziWriterAnimation = forwardRef<
  HanziWriterAnimationHandle,
  HanziWriterAnimationProps
>(function HanziWriterAnimation(
  { glyph, scriptVariant, width, height, autoPlay = true, className, onReady },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerHostRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<InstanceType<typeof HanziWriter> | null>(null);

  const [size, setSize] = useState(0);
  const [loadState, setLoadState] = useState<HanziCharDataState>('loading');
  // Bumped to force writer recreation after a failed load (manual retry).
  const [loadAttempt, setLoadAttempt] = useState(0);

  const maxSize = Math.max(1, width ?? DEFAULT_MAX_SIZE);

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
    if (!w) {
      // Failed or not yet mounted: retry the data load.
      setLoadState('loading');
      setLoadAttempt((n) => n + 1);
      return;
    }
    void w.animateCharacter();
  }, []);

  useImperativeHandle(ref, () => ({ play, pause, replay }), [play, pause, replay]);

  // Self-measure container → square size = min(containerWidth, max) (F-09).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const measured = rect.width > 0 ? rect.width : maxSize;
      const next = Math.floor(Math.min(measured, maxSize));
      setSize((prev) => (prev === next ? prev : next));
    };

    update();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxSize]);

  // Create / recreate the writer when glyph, variant, size, or retry changes.
  useEffect(() => {
    const el = writerHostRef.current;
    if (!el || !glyph || size <= 0) return;

    setLoadState('loading');

    // Clear previous SVG children (hanzi-writer has no destroy()).
    while (el.firstChild) el.removeChild(el.firstChild);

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
        loadCharData(String(scriptVariant), _char)
          .then((data) => {
            setLoadState('ready');
            onComplete(data);
          })
          .catch((err: unknown) => {
            setLoadState('failed');
            onError(err instanceof Error ? err : new Error(String(err)));
          });
      },
      onLoadCharDataError: (err) => {
        setLoadState('failed');
        warnLoadError(String(scriptVariant), glyph, err);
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
    // loadAttempt intentionally omitted from lint-disable: it forces retry recreation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glyph, scriptVariant, size, autoPlay, onReady, loadAttempt]);

  // Reset load state when the target character changes.
  useEffect(() => {
    setLoadState('loading');
  }, [glyph, scriptVariant]);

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

  const showFallback = loadState === 'failed';

  return (
    <div
      ref={containerRef}
      className={className}
      data-hanzi-writer=""
      data-load-state={loadState}
      data-script-variant={String(scriptVariant)}
      aria-label={`Stroke order animation for character ${glyph}`}
      style={{
        width: '100%',
        height: '100%',
        maxWidth: `${maxSize}px`,
        maxHeight: `${height ?? maxSize}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      {/* Writer host: square, centered; hidden while showing fallback. */}
      <div
        ref={writerHostRef}
        style={{
          width: size > 0 ? `${size}px` : 0,
          height: size > 0 ? `${size}px` : 0,
          visibility: showFallback ? 'hidden' : 'visible',
        }}
      />

      {/* Visible fallback when character JSON cannot load (F-04). */}
      {showFallback ? (
        <div
          data-testid="hanzi-writer-fallback"
          role="img"
          aria-label={`Stroke order unavailable for ${glyph}`}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#9ca3af',
            userSelect: 'none',
          }}
        >
          <span
            style={{
              fontSize: `${Math.max(32, Math.round((size || maxSize) * 0.55))}px`,
              lineHeight: 1,
            }}
          >
            {glyph}
          </span>
        </div>
      ) : null}
    </div>
  );
});

export default HanziWriterAnimation;
