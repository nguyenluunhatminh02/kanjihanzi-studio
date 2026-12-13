import { describe, expect, it } from 'vitest';

import { canonicalJson, computeChecksum, sha256Hex } from '../checksum';

describe('sha256Hex', () => {
  it('matches the published SHA-256 test vector for "abc"', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('returns a 64-character lowercase hex string', () => {
    expect(sha256Hex('')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('canonicalJson', () => {
  it('sorts object keys recursively', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
  });

  it('preserves array order', () => {
    expect(canonicalJson([3, 1, 2])).toBe('[3,1,2]');
  });

  it('omits undefined object properties', () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
  });
});

describe('computeChecksum', () => {
  it('uses the sha256:<hex> prefix form from the PRD', () => {
    // Values are hashed as canonical JSON, so the string "abc" hashes as '"abc"'.
    expect(computeChecksum('abc')).toBe(
      'sha256:6cc43f858fbb763301637b5af970e2a46b46f461f27e5a0f41e009c59b827b25',
    );
    expect(computeChecksum('abc')).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('is independent of object key insertion order', () => {
    const a = { characterId: 'x', strokeCount: 1, nested: { y: 2, z: 3 } };
    const b = { nested: { z: 3, y: 2 }, strokeCount: 1, characterId: 'x' };
    expect(computeChecksum(a)).toBe(computeChecksum(b));
  });

  it('changes when array order changes', () => {
    expect(computeChecksum([1, 2])).not.toBe(computeChecksum([2, 1]));
  });

  it('changes when values change', () => {
    expect(computeChecksum({ a: 1 })).not.toBe(computeChecksum({ a: 2 }));
  });

  it('is deterministic across calls', () => {
    const value = { strokes: [{ index: 0, points: [{ x: 0.5, y: 0.5 }] }] };
    expect(computeChecksum(value)).toBe(computeChecksum(value));
  });
});
