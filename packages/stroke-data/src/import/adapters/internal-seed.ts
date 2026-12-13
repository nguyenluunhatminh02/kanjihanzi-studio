/**
 * Re-export for the internal seed JSON adapter.
 * Canonical implementation lives in internal-seed.adapter.ts.
 */

export {
  InternalSeedAdapter,
  createInternalSeedAdapter,
} from './internal-seed.adapter';

import { InternalSeedAdapter } from './internal-seed.adapter';
import type { ParseResult } from '../types';

/**
 * Parse internal seed JSON content into SourceRecords.
 * Convenience wrapper around InternalSeedAdapter.parse.
 */
export function parseInternalSeedJson(
  content: string | Uint8Array,
): ParseResult {
  return new InternalSeedAdapter().parse(content);
}
