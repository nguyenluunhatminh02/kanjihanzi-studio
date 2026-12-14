/**
 * Unit tests for WritingCanvas mode gating (strict mode separation).
 *
 * Covers:
 * - acceptsDrawingInput returns false for ANIMATION mode
 * - acceptsDrawingInput returns true for TRACE and FREEHAND modes
 * - acceptsDrawingInput respects the disabled flag
 */

import { describe, it, expect } from 'vitest';
import { acceptsDrawingInput } from './WritingCanvas';

describe('WritingCanvas mode gating', () => {
  describe('acceptsDrawingInput', () => {
    it('returns false for ANIMATION mode (strict read-only)', () => {
      expect(acceptsDrawingInput('ANIMATION')).toBe(false);
      expect(acceptsDrawingInput('ANIMATION', false)).toBe(false);
    });

    it('returns true for TRACE mode', () => {
      expect(acceptsDrawingInput('TRACE')).toBe(true);
      expect(acceptsDrawingInput('TRACE', false)).toBe(true);
    });

    it('returns true for FREEHAND mode', () => {
      expect(acceptsDrawingInput('FREEHAND')).toBe(true);
      expect(acceptsDrawingInput('FREEHAND', false)).toBe(true);
    });

    it('returns false when disabled is true regardless of mode', () => {
      expect(acceptsDrawingInput('ANIMATION', true)).toBe(false);
      expect(acceptsDrawingInput('TRACE', true)).toBe(false);
      expect(acceptsDrawingInput('FREEHAND', true)).toBe(false);
    });
  });
});
