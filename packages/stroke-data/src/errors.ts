/**
 * Typed errors raised by stroke-data converters.
 *
 * Converters fail loudly on invalid input instead of silently producing
 * geometry that would corrupt downstream evaluation.
 */

export type StrokeDataErrorCode =
  | 'INVALID_COORDINATE_BOUNDS'
  | 'INVALID_SOURCE_POINT'
  | 'SVG_PATH_PARSE'
  | 'UNSUPPORTED_PATH_COMMAND'
  | 'CENTERLINE_DERIVATION';

/** Base class for all stroke-data converter errors. */
export class StrokeDataError extends Error {
  readonly code: StrokeDataErrorCode;

  constructor(code: StrokeDataErrorCode, message: string) {
    super(message);
    this.name = 'StrokeDataError';
    this.code = code;
  }
}

/** Thrown when a coordinate system has non-positive or non-finite dimensions. */
export class InvalidCoordinateBoundsError extends StrokeDataError {
  constructor(message: string) {
    super('INVALID_COORDINATE_BOUNDS', message);
    this.name = 'InvalidCoordinateBoundsError';
  }
}

/** Thrown when a source point is non-finite or outside declared bounds. */
export class InvalidSourcePointError extends StrokeDataError {
  constructor(message: string) {
    super('INVALID_SOURCE_POINT', message);
    this.name = 'InvalidSourcePointError';
  }
}

/** Thrown when an SVG path string cannot be parsed. */
export class SvgPathParseError extends StrokeDataError {
  constructor(message: string) {
    super('SVG_PATH_PARSE', message);
    this.name = 'SvgPathParseError';
  }
}

/** Thrown when an SVG path uses a command this parser does not implement. */
export class UnsupportedPathCommandError extends SvgPathParseError {
  constructor(command: string) {
    super(`Unsupported SVG path command: ${command}`);
    this.name = 'UnsupportedPathCommandError';
  }
}

/** Thrown when a centerline cannot be derived (empty or degenerate geometry). */
export class CenterlineDerivationError extends StrokeDataError {
  constructor(message: string) {
    super('CENTERLINE_DERIVATION', message);
    this.name = 'CenterlineDerivationError';
  }
}
