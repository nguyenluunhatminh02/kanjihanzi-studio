/**
 * Adapter registry and base helpers for source format parsers (PRD 21.3).
 */

import type { ParseResult, StrokeSourceAdapter } from '../types';

/** Thrown when a source document cannot be parsed at all. */
export class StrokeParseError extends Error {
  constructor(
    message: string,
    readonly formatId: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'StrokeParseError';
  }
}

/**
 * Parse content to UTF-8 text. Accepts string or byte array so adapters
 * can be fed either in-memory strings or raw file bytes.
 */
export function toText(content: string | Uint8Array): string {
  if (typeof content === 'string') {
    return content;
  }
  return new TextDecoder('utf-8').decode(content);
}

/**
 * Minimal registry of adapters keyed by formatId.
 * Register adapters once and resolve them by id at import time.
 */
export class AdapterRegistry {
  private readonly adapters = new Map<string, StrokeSourceAdapter>();

  register(adapter: StrokeSourceAdapter): this {
    this.adapters.set(adapter.formatId, adapter);
    return this;
  }

  get(formatId: string): StrokeSourceAdapter | undefined {
    return this.adapters.get(formatId);
  }

  list(): StrokeSourceAdapter[] {
    return [...this.adapters.values()];
  }

  has(formatId: string): boolean {
    return this.adapters.has(formatId);
  }
}

/** Parse with an adapter, wrapping failures in StrokeParseError. */
export function parseWithAdapter(
  adapter: StrokeSourceAdapter,
  content: string | Uint8Array,
): ParseResult {
  try {
    return adapter.parse(content);
  } catch (err) {
    if (err instanceof StrokeParseError) {
      throw err;
    }
    const message = err instanceof Error ? err.message : String(err);
    throw new StrokeParseError(
      `${adapter.name} failed to parse content: ${message}`,
      adapter.formatId,
      err,
    );
  }
}
