/**
 * Minimal SVG path parser and polyline flattener.
 *
 * Supports the commands stroke-outline datasets actually use:
 * M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, A/a, Z/z (absolute and relative).
 * The parser normalizes everything to absolute commands and tracks the
 * current/subpath points required to resolve relative coordinates.
 * Flattening samples curves and arcs into polyline vertices; straight
 * segments contribute their endpoints only. Output stays in source
 * coordinates — callers normalize afterwards.
 */

import { SvgPathParseError, UnsupportedPathCommandError } from './errors';
import type { SourcePoint } from './normalize';

/** Absolute path commands produced by the parser. */
export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'H'; x: number }
  | { type: 'V'; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'S'; x2: number; y2: number; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'T'; x: number; y: number }
  | {
      type: 'A';
      rx: number;
      ry: number;
      rotation: number;
      largeArc: boolean;
      sweep: boolean;
      x: number;
      y: number;
    }
  | { type: 'Z' };

export interface FlattenPathOptions {
  /** Samples per curve segment (default 16). Arcs scale this by sweep angle. */
  samplesPerCurve?: number;
}

const DEFAULT_SAMPLES_PER_CURVE = 16;
const MIN_SAMPLES = 2;
const NUMBER_PATTERN = /[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?/y;

/**
 * Parse an SVG path string into absolute commands.
 *
 * @throws SvgPathParseError on malformed input.
 * @throws UnsupportedPathCommandError for commands outside the supported set.
 */
export function parseSvgPath(d: string): PathCommand[] {
  if (typeof d !== 'string') {
    throw new SvgPathParseError('SVG path must be a string');
  }
  return new PathParser(d).parse();
}

class PathParser {
  private index = 0;
  private cx = 0;
  private cy = 0;
  private subpathX = 0;
  private subpathY = 0;
  private previousType: string | null = null;

  constructor(private readonly src: string) {}

  parse(): PathCommand[] {
    const commands: PathCommand[] = [];

    this.skipSeparators();
    if (this.index >= this.src.length) {
      throw new SvgPathParseError('SVG path is empty');
    }

    while (this.index < this.src.length) {
      this.skipSeparators();
      if (this.index >= this.src.length) {
        break;
      }

      const ch = this.src[this.index]!;
      let type: string;
      if (/[MmLlHhVvCcSsQqTtAaZz]/.test(ch)) {
        type = ch;
        this.index += 1;
        if (this.previousType === null && type.toUpperCase() !== 'M') {
          throw new SvgPathParseError('SVG path must begin with a moveto (M/m)');
        }
      } else if (this.previousType !== null && /[+-.\d]/.test(ch)) {
        // Implicit repetition: extra coordinate sets continue the previous
        // command, except that extra pairs after moveto are linetos.
        type =
          this.previousType === 'M' ? 'L' : this.previousType === 'm' ? 'l' : this.previousType;
      } else {
        throw new SvgPathParseError(
          `Expected a path command at position ${this.index}, got ${JSON.stringify(ch)}`,
        );
      }

      this.emitCommand(commands, type);
      this.previousType = type;
    }

    return commands;
  }

  private emitCommand(commands: PathCommand[], type: string): void {
    const upper = type.toUpperCase();
    const absolute = type === upper;

    switch (upper) {
      case 'M': {
        const x = this.readNumber();
        const y = this.readNumber();
        this.cx = absolute ? x : this.cx + x;
        this.cy = absolute ? y : this.cy + y;
        this.subpathX = this.cx;
        this.subpathY = this.cy;
        commands.push({ type: 'M', x: this.cx, y: this.cy });
        return;
      }
      case 'L': {
        const x = this.readNumber();
        const y = this.readNumber();
        this.cx = absolute ? x : this.cx + x;
        this.cy = absolute ? y : this.cy + y;
        commands.push({ type: 'L', x: this.cx, y: this.cy });
        return;
      }
      case 'H': {
        const x = this.readNumber();
        this.cx = absolute ? x : this.cx + x;
        commands.push({ type: 'H', x: this.cx });
        return;
      }
      case 'V': {
        const y = this.readNumber();
        this.cy = absolute ? y : this.cy + y;
        commands.push({ type: 'V', y: this.cy });
        return;
      }
      case 'C': {
        const x1 = this.readNumber();
        const y1 = this.readNumber();
        const x2 = this.readNumber();
        const y2 = this.readNumber();
        const x = this.readNumber();
        const y = this.readNumber();
        const ax1 = absolute ? x1 : this.cx + x1;
        const ay1 = absolute ? y1 : this.cy + y1;
        const ax2 = absolute ? x2 : this.cx + x2;
        const ay2 = absolute ? y2 : this.cy + y2;
        const ax = absolute ? x : this.cx + x;
        const ay = absolute ? y : this.cy + y;
        commands.push({ type: 'C', x1: ax1, y1: ay1, x2: ax2, y2: ay2, x: ax, y: ay });
        this.cx = ax;
        this.cy = ay;
        return;
      }
      case 'S': {
        const x2 = this.readNumber();
        const y2 = this.readNumber();
        const x = this.readNumber();
        const y = this.readNumber();
        const ax2 = absolute ? x2 : this.cx + x2;
        const ay2 = absolute ? y2 : this.cy + y2;
        const ax = absolute ? x : this.cx + x;
        const ay = absolute ? y : this.cy + y;
        commands.push({ type: 'S', x2: ax2, y2: ay2, x: ax, y: ay });
        this.cx = ax;
        this.cy = ay;
        return;
      }
      case 'Q': {
        const x1 = this.readNumber();
        const y1 = this.readNumber();
        const x = this.readNumber();
        const y = this.readNumber();
        const ax1 = absolute ? x1 : this.cx + x1;
        const ay1 = absolute ? y1 : this.cy + y1;
        const ax = absolute ? x : this.cx + x;
        const ay = absolute ? y : this.cy + y;
        commands.push({ type: 'Q', x1: ax1, y1: ay1, x: ax, y: ay });
        this.cx = ax;
        this.cy = ay;
        return;
      }
      case 'T': {
        const x = this.readNumber();
        const y = this.readNumber();
        this.cx = absolute ? x : this.cx + x;
        this.cy = absolute ? y : this.cy + y;
        commands.push({ type: 'T', x: this.cx, y: this.cy });
        return;
      }
      case 'A': {
        const rx = this.readNumber();
        const ry = this.readNumber();
        const rotation = this.readNumber();
        const largeArc = this.readFlag();
        const sweep = this.readFlag();
        const x = this.readNumber();
        const y = this.readNumber();
        if (rx < 0 || ry < 0) {
          throw new SvgPathParseError('Arc radii must be non-negative');
        }
        this.cx = absolute ? x : this.cx + x;
        this.cy = absolute ? y : this.cy + y;
        commands.push({ type: 'A', rx, ry, rotation, largeArc, sweep, x: this.cx, y: this.cy });
        return;
      }
      case 'Z': {
        commands.push({ type: 'Z' });
        this.cx = this.subpathX;
        this.cy = this.subpathY;
        return;
      }
      default:
        throw new UnsupportedPathCommandError(type);
    }
  }

  private skipSeparators(): void {
    while (this.index < this.src.length && /[\s,]/.test(this.src[this.index]!)) {
      this.index += 1;
    }
  }

  private readNumber(): number {
    this.skipSeparators();
    NUMBER_PATTERN.lastIndex = this.index;
    const match = NUMBER_PATTERN.exec(this.src);
    if (!match || match.index !== this.index) {
      throw new SvgPathParseError(`Expected a number at position ${this.index} in SVG path`);
    }
    this.index = NUMBER_PATTERN.lastIndex;
    const value = Number(match[0]);
    if (!Number.isFinite(value)) {
      throw new SvgPathParseError(`Invalid number ${JSON.stringify(match[0])}`);
    }
    return value;
  }

  /** SVG arc flags are a single 0/1 character and may be glued to the next value. */
  private readFlag(): boolean {
    this.skipSeparators();
    const ch = this.src[this.index];
    if (ch !== '0' && ch !== '1') {
      throw new SvgPathParseError(`Expected arc flag 0 or 1 at position ${this.index}`);
    }
    this.index += 1;
    return ch === '1';
  }
}

// ---------------------------------------------------------------------------
// Flattening
// ---------------------------------------------------------------------------

function cubicAt(
  p0: SourcePoint,
  p1: SourcePoint,
  p2: SourcePoint,
  p3: SourcePoint,
  t: number,
): SourcePoint {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function quadraticAt(p0: SourcePoint, p1: SourcePoint, p2: SourcePoint, t: number): SourcePoint {
  const mt = 1 - t;
  const a = mt * mt;
  const b = 2 * mt * t;
  const c = t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x,
    y: a * p0.y + b * p1.y + c * p2.y,
  };
}

/** SVG F.6.5 endpoint-to-center arc conversion, then angular sampling. */
function sampleArc(
  from: SourcePoint,
  rx: number,
  ry: number,
  rotationDeg: number,
  largeArc: boolean,
  sweep: boolean,
  to: SourcePoint,
  samples: number,
): SourcePoint[] {
  if (rx === 0 || ry === 0) {
    return [to];
  }
  if (from.x === to.x && from.y === to.y) {
    return [];
  }

  const phi = (rotationDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (from.x - to.x) / 2;
  const dy2 = (from.y - to.y) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  // Scale radii up if they cannot span the endpoints (SVG F.6.6).
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  let rxScaled = rx;
  let ryScaled = ry;
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rxScaled = rx * s;
    ryScaled = ry * s;
  }

  const rx2 = rxScaled * rxScaled;
  const ry2 = ryScaled * ryScaled;
  const numerator = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p;
  const denominator = rx2 * y1p * y1p + ry2 * x1p * x1p;
  const factor = Math.sqrt(Math.max(0, numerator / denominator));
  const sign = largeArc !== sweep ? 1 : -1;
  const cxp = sign * factor * ((rxScaled * y1p) / ryScaled);
  const cyp = sign * factor * (-(ryScaled * x1p) / rxScaled);

  const cx = cosPhi * cxp - sinPhi * cyp + (from.x + to.x) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (from.y + to.y) / 2;

  const ux = (x1p - cxp) / rxScaled;
  const uy = (y1p - cyp) / ryScaled;
  const vx = (-x1p - cxp) / rxScaled;
  const vy = (-y1p - cyp) / ryScaled;

  const startAngle = Math.atan2(uy, ux);
  let deltaAngle = Math.atan2(vy, vx) - startAngle;
  if (!sweep && deltaAngle > 0) {
    deltaAngle -= 2 * Math.PI;
  }
  if (sweep && deltaAngle < 0) {
    deltaAngle += 2 * Math.PI;
  }

  const count = Math.max(MIN_SAMPLES, Math.ceil((Math.abs(deltaAngle) / (2 * Math.PI)) * samples));
  const points: SourcePoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const angle = startAngle + (deltaAngle * i) / count;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    points.push({
      x: cx + rxScaled * cosA * cosPhi - ryScaled * sinA * sinPhi,
      y: cy + rxScaled * cosA * sinPhi + ryScaled * sinA * cosPhi,
    });
  }
  // Guarantee the exact endpoint despite floating-point drift.
  points[points.length - 1] = to;
  return points;
}

/**
 * Flatten parsed path commands into a source-space polyline.
 *
 * Curve segments are sampled at `samplesPerCurve` evenly spaced parameters;
 * arc sampling scales with sweep angle. Consecutive duplicate points are
 * removed.
 */
export function flattenPathToPolyline(
  commands: readonly PathCommand[],
  options: FlattenPathOptions = {},
): SourcePoint[] {
  const samples = Math.max(
    MIN_SAMPLES,
    Math.floor(options.samplesPerCurve ?? DEFAULT_SAMPLES_PER_CURVE),
  );
  const polyline: SourcePoint[] = [];
  let current: SourcePoint = { x: 0, y: 0 };
  let subpathStart: SourcePoint = { x: 0, y: 0 };
  let previousControl: SourcePoint | null = null;
  let previousType: PathCommand['type'] | null = null;

  const push = (point: SourcePoint): void => {
    const last = polyline[polyline.length - 1];
    if (last && Math.abs(last.x - point.x) < 1e-12 && Math.abs(last.y - point.y) < 1e-12) {
      return;
    }
    polyline.push(point);
  };

  for (const command of commands) {
    switch (command.type) {
      case 'M': {
        current = { x: command.x, y: command.y };
        subpathStart = current;
        push(current);
        previousControl = null;
        break;
      }
      case 'L': {
        current = { x: command.x, y: command.y };
        push(current);
        previousControl = null;
        break;
      }
      case 'H': {
        current = { x: command.x, y: current.y };
        push(current);
        previousControl = null;
        break;
      }
      case 'V': {
        current = { x: current.x, y: command.y };
        push(current);
        previousControl = null;
        break;
      }
      case 'C': {
        const p1 = { x: command.x1, y: command.y1 };
        const p2 = { x: command.x2, y: command.y2 };
        const p3 = { x: command.x, y: command.y };
        for (let i = 1; i <= samples; i += 1) {
          push(cubicAt(current, p1, p2, p3, i / samples));
        }
        previousControl = p2;
        current = p3;
        break;
      }
      case 'S': {
        const p1: SourcePoint =
          previousType === 'C' || previousType === 'S'
            ? {
                x: 2 * current.x - (previousControl?.x ?? current.x),
                y: 2 * current.y - (previousControl?.y ?? current.y),
              }
            : current;
        const p2 = { x: command.x2, y: command.y2 };
        const p3 = { x: command.x, y: command.y };
        for (let i = 1; i <= samples; i += 1) {
          push(cubicAt(current, p1, p2, p3, i / samples));
        }
        previousControl = p2;
        current = p3;
        break;
      }
      case 'Q': {
        const p1 = { x: command.x1, y: command.y1 };
        const p2 = { x: command.x, y: command.y };
        for (let i = 1; i <= samples; i += 1) {
          push(quadraticAt(current, p1, p2, i / samples));
        }
        previousControl = p1;
        current = p2;
        break;
      }
      case 'T': {
        const p1: SourcePoint =
          previousType === 'Q' || previousType === 'T'
            ? {
                x: 2 * current.x - (previousControl?.x ?? current.x),
                y: 2 * current.y - (previousControl?.y ?? current.y),
              }
            : current;
        const p2 = { x: command.x, y: command.y };
        for (let i = 1; i <= samples; i += 1) {
          push(quadraticAt(current, p1, p2, i / samples));
        }
        previousControl = p1;
        current = p2;
        break;
      }
      case 'A': {
        const sampled = sampleArc(
          current,
          command.rx,
          command.ry,
          command.rotation,
          command.largeArc,
          command.sweep,
          { x: command.x, y: command.y },
          samples,
        );
        for (const point of sampled) {
          push(point);
        }
        current = { x: command.x, y: command.y };
        previousControl = null;
        break;
      }
      case 'Z': {
        push(subpathStart);
        current = subpathStart;
        previousControl = null;
        break;
      }
    }
    previousType = command.type;
  }

  return polyline;
}
