/**
 * Re-export for the KanjiVG-like XML stub adapter.
 * Canonical implementation lives in kanjivg.adapter.ts.
 */

export {
  KanjiVGAdapter,
  createKanjiVGAdapter,
} from './kanjivg.adapter';

import { KanjiVGAdapter } from './kanjivg.adapter';
import type { ParseResult } from '../types';

/**
 * Parse KanjiVG-like XML (or JSON fixture) content into SourceRecords.
 * Convenience wrapper around KanjiVGAdapter.parse.
 */
export function parseKanjiVGXml(
  content: string | Uint8Array,
): ParseResult {
  return new KanjiVGAdapter().parse(content);
}
