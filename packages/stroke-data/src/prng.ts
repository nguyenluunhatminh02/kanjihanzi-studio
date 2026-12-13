/**
 * Deterministic PRNG helpers for synthetic stroke generation.
 *
 * Mulberry32 seeded from a 32-bit integer derived from the glyph's
 * Unicode code point and stroke index, so regeneration is stable.
 */

/** Mulberry32: small, fast, fully deterministic PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit hash of a string (stable across runs and platforms). */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Combine glyph + stroke index into a PRNG seed. */
export function strokeSeed(glyph: string, strokeIndex: number): number {
  return (hashString(glyph) ^ Math.imul(strokeIndex + 1, 0x9e3779b9)) >>> 0;
}
