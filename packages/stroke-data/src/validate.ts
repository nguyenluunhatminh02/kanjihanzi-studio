/**
 * Stroke data validation (PRD sections 21.4, 17.10).
 * Quality checks required before publishing an asset.
 */

import type {
  CharacterStrokeData,
  StrokeValidationContext,
  StrokeValidationResult,
  ValidationIssue,
} from './format';
import { parseSvgPath } from './svg-path';

const SCRIPT_VARIANTS = ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'];

/**
 * Validate a Unicode sequence string.
 * Accepts "U+XXXX" tokens (space-separated) or literal character sequences.
 * Returns an error message, or null when valid.
 */
export function validateUnicodeSequence(
  sequence: string | undefined | null,
): string | null {
  if (sequence === undefined || sequence === null) {
    return 'Unicode sequence is missing';
  }
  const trimmed = sequence.trim();
  if (trimmed === '') {
    return 'Unicode sequence is missing';
  }

  // Literal character sequence (no U+ tokens): validate each code point.
  if (!/U\+/i.test(trimmed)) {
    for (const ch of trimmed) {
      const code = ch.codePointAt(0);
      if (code === undefined || !isValidCodePoint(code)) {
        return `Invalid Unicode code point in sequence: ${JSON.stringify(ch)}`;
      }
    }
    return null;
  }

  // U+ token notation.
  const tokens = trimmed.split(/\s+/);
  for (const token of tokens) {
    if (!/^U\+[0-9A-Fa-f]{1,6}$/.test(token)) {
      return `Invalid Unicode token: ${token}`;
    }
    const hex = token.slice(2);
    const code = Number.parseInt(hex, 16);
    if (!Number.isFinite(code) || !isValidCodePoint(code)) {
      return `Invalid Unicode code point: ${token}`;
    }
  }
  return null;
}

function isValidCodePoint(code: number): boolean {
  if (code < 0 || code > 0x10ffff) return false;
  // Reject surrogate range.
  if (code >= 0xd800 && code <= 0xdfff) return false;
  return true;
}

/**
 * Parse a Unicode sequence string into code points.
 * Returns null when the sequence is invalid.
 */
export function parseUnicodeSequence(
  sequence: string | undefined | null,
): number[] | null {
  if (validateUnicodeSequence(sequence) !== null) {
    return null;
  }
  const trimmed = (sequence as string).trim();

  if (!/U\+/i.test(trimmed)) {
    const codes: number[] = [];
    for (const ch of trimmed) {
      const code = ch.codePointAt(0);
      if (code === undefined) return null;
      codes.push(code);
    }
    return codes;
  }

  const tokens = trimmed.split(/\s+/);
  const codes: number[] = [];
  for (const token of tokens) {
    const code = Number.parseInt(token.slice(2), 16);
    if (!Number.isFinite(code)) return null;
    codes.push(code);
  }
  return codes;
}

/**
 * Validate stroke asset data against PRD section 21.4 quality checks.
 * Runs all checks and collects every issue rather than stopping at the first.
 */
export function validateStrokeData(
  data: CharacterStrokeData,
  context?: StrokeValidationContext,
): StrokeValidationResult {
  const issues: ValidationIssue[] = [];

  if (typeof data !== 'object' || data === null) {
    issues.push({
      code: 'INVALID_STROKE_GEOMETRY',
      message: 'Stroke data is missing or not an object',
    });
    return { valid: false, issues };
  }

  const strokes = Array.isArray(data.strokes) ? data.strokes : null;
  if (strokes === null) {
    issues.push({
      code: 'INVALID_STROKE_GEOMETRY',
      message: 'Stroke data.strokes is missing or not an array',
    });
    return { valid: false, issues };
  }

  // --- Language and script variant presence (PRD 21.4) ---
  // The script variant must be one of the supported values; the character
  // language is only checkable when character context is provided.
  const scriptVariant = data.scriptVariant;
  const hasScript =
    typeof scriptVariant === 'string' && SCRIPT_VARIANTS.includes(scriptVariant);
  const languageFromContext = context?.character?.languageCode;
  const languageRequired = context?.character !== undefined;
  const hasLanguage =
    !languageRequired ||
    (typeof languageFromContext === 'string' && languageFromContext.trim() !== '');

  if (!hasLanguage || !hasScript) {
    issues.push({
      code: 'MISSING_LANGUAGE_OR_SCRIPT',
      message: !hasScript
        ? 'Script variant is missing or not a supported value'
        : 'Character language is missing',
    });
  }

  // --- Unicode sequence validity ---
  if (context?.character) {
    const unicodeError = validateUnicodeSequence(
      context.character.unicodeSequence,
    );
    if (unicodeError !== null) {
      issues.push({
        code: 'INVALID_UNICODE_SEQUENCE',
        message: unicodeError,
      });
    }
  }

  // --- Stroke count checks ---
  const strokeCount = data.strokeCount;
  const expectedFromMeta = context?.character?.strokeCount;
  const countValid =
    typeof strokeCount === 'number' &&
    Number.isInteger(strokeCount) &&
    strokeCount > 0;

  if (!countValid || strokeCount !== strokes.length) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Asset declares strokeCount=${String(strokeCount)} but has ${strokes.length} stroke(s)`,
    });
  }

  if (
    typeof expectedFromMeta === 'number' &&
    expectedFromMeta > 0 &&
    strokeCount !== expectedFromMeta
  ) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Asset strokeCount=${String(strokeCount)} does not match character metadata strokeCount=${expectedFromMeta}`,
    });
  }

  // --- Coordinate system ---
  const cs = data.coordinateSystem;
  if (
    typeof cs !== 'object' ||
    cs === null ||
    typeof cs.width !== 'number' ||
    typeof cs.height !== 'number' ||
    !Number.isFinite(cs.width) ||
    !Number.isFinite(cs.height) ||
    cs.width <= 0 ||
    cs.height <= 0
  ) {
    issues.push({
      code: 'INVALID_COORDINATE_SYSTEM',
      message: 'Coordinate system dimensions must be positive finite numbers',
    });
  }

  // --- Per-stroke geometry ---
  strokes.forEach((stroke, position) => {
    if (typeof stroke !== 'object' || stroke === null) {
      issues.push({
        code: 'INVALID_STROKE_GEOMETRY',
        message: `Stroke at position ${position} is not an object`,
        strokeIndex: position,
      });
      return;
    }

    // Index must match position.
    if (stroke.index !== position) {
      issues.push({
        code: 'STROKE_INDEX_MISMATCH',
        message: `Stroke index ${String(stroke.index)} does not match position ${position}`,
        strokeIndex: position,
      });
    }

    // Centerline.
    const centerline = stroke.centerline;
    if (!Array.isArray(centerline)) {
      issues.push({
        code: 'EMPTY_CENTERLINE',
        message: 'Stroke centerline is missing',
        strokeIndex: position,
      });
    } else if (centerline.length === 0) {
      issues.push({
        code: 'EMPTY_CENTERLINE',
        message: 'Stroke centerline is empty',
        strokeIndex: position,
      });
    } else {
      if (centerline.length < 2) {
        issues.push({
          code: 'INVALID_STROKE_GEOMETRY',
          message: 'Stroke centerline must contain at least two points',
          strokeIndex: position,
        });
      }
      const hasBadPoint = centerline.some(
        (p) =>
          typeof p !== 'object' ||
          p === null ||
          typeof p.x !== 'number' ||
          typeof p.y !== 'number' ||
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y),
      );
      if (hasBadPoint) {
        issues.push({
          code: 'INVALID_STROKE_GEOMETRY',
          message: 'Stroke centerline contains non-finite coordinates',
          strokeIndex: position,
        });
      } else {
        const outOfBounds = centerline.some(
          (p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1,
        );
        if (outOfBounds) {
          issues.push({
            code: 'COORDINATES_OUT_OF_BOUNDS',
            message: 'Stroke coordinates outside normalized [0,1] range',
            strokeIndex: position,
          });
        }
      }
    }

    // Anchors.
    const start = stroke.startAnchor;
    const end = stroke.endAnchor;
    const startOk =
      typeof start === 'object' &&
      start !== null &&
      typeof start.x === 'number' &&
      typeof start.y === 'number';
    const endOk =
      typeof end === 'object' &&
      end !== null &&
      typeof end.x === 'number' &&
      typeof end.y === 'number';
    if (!startOk || !endOk) {
      issues.push({
        code: 'MISSING_ANCHORS',
        message: 'Stroke missing start or end anchor',
        strokeIndex: position,
      });
    }

    // Outline path.
    if (stroke.outlinePath !== undefined) {
      const path = stroke.outlinePath;
      if (typeof path !== 'string' || path.trim() === '') {
        issues.push({
          code: 'MALFORMED_OUTLINE',
          message: 'Stroke has empty outline path',
          strokeIndex: position,
        });
      } else {
        try {
          parseSvgPath(path);
        } catch {
          issues.push({
            code: 'MALFORMED_OUTLINE',
            message: 'Stroke outline path is not parseable',
            strokeIndex: position,
          });
        }
      }
    }

    // Direction metadata status must be boolean.
    if (typeof stroke.directionVerified !== 'boolean') {
      issues.push({
        code: 'INVALID_DIRECTION_STATUS',
        message: 'Direction verification status must be boolean',
        strokeIndex: position,
      });
    }

    // Quality status must be a known enum value.
    const qs = stroke.qualityStatus;
    if (qs !== 'VERIFIED' && qs !== 'REVIEWED' && qs !== 'UNVERIFIED') {
      issues.push({
        code: 'INVALID_DIRECTION_STATUS',
        message: `Invalid quality status: ${String(qs)}`,
        strokeIndex: position,
      });
    }
  });

  // --- Renderable (preview tool) ---
  if (context && context.renderable === false) {
    issues.push({
      code: 'ASSET_NOT_RENDERABLE',
      message: 'Asset cannot be rendered in the preview tool',
    });
  }

  // --- Source and license metadata ---
  if (context && context.source) {
    const { name, license } = context.source;
    if (!name || name.trim() === '' || !license || license.trim() === '') {
      issues.push({
        code: 'MISSING_SOURCE_METADATA',
        message: 'Source name and license are required',
      });
    }
  }

  // --- Identity match between character metadata and asset ---
  if (context?.character) {
    const charId = context.character.id;
    if (charId !== undefined && charId !== data.characterId) {
      issues.push({
        code: 'ASSET_IDENTITY_MISMATCH',
        message: `Asset characterId ${data.characterId} does not match character id ${charId}`,
      });
    }

    const glyph = context.character.glyph;
    const unicodeSeq = context.character.unicodeSequence;
    if (glyph !== undefined && unicodeSeq !== undefined) {
      const codes = parseUnicodeSequence(unicodeSeq);
      if (codes !== null && codes.length === 1) {
        const expectedGlyph = String.fromCodePoint(codes[0]!);
        if (expectedGlyph !== glyph) {
          issues.push({
            code: 'ASSET_IDENTITY_MISMATCH',
            message: `Character glyph ${glyph} does not match Unicode sequence ${unicodeSeq}`,
          });
        }
      }
    }
  }

  return { valid: issues.length === 0, issues };
}
