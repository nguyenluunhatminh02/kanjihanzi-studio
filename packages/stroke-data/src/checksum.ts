/**
 * Immutable asset checksums (PRD sections 21.5, 29.1).
 *
 * Published stroke assets are content-addressed by checksum, so the digest
 * must be deterministic: objects are serialized with recursively sorted keys
 * (canonical JSON) before hashing. The result uses the `sha256:<hex>` prefix
 * form shown in the PRD asset examples.
 */

import { createHash } from 'node:crypto';

/** Recursively sort object keys so serialization is order-independent. */
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      const entry = source[key];
      if (entry !== undefined) {
        result[key] = canonicalize(entry);
      }
    }
    return result;
  }
  return value;
}

/**
 * Serialize a value as canonical JSON: deterministic key order, no
 * insignificant whitespace. `undefined` object properties are omitted and
 * `undefined` array items become `null`, matching `JSON.stringify`.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value)) ?? 'null';
}

/** Lowercase hex SHA-256 digest of a UTF-8 string. */
export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Content checksum of an arbitrary value as `sha256:<64 hex chars>`.
 *
 * Objects with the same content in different key order produce the same
 * checksum; array order remains significant.
 */
export function computeChecksum(value: unknown): string {
  return `sha256:${sha256Hex(canonicalJson(value))}`;
}
