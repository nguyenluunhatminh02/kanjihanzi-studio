import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateAttemptRequestInput } from '@kanjihanzi/shared';
import type { CreateAttemptDto, UserStrokeDto } from './dto/create-attempt.dto';

/** Known stroke error codes (PRD section 17.10). */
const STROKE_ERROR_CODES = new Set([
  'WRONG_ORDER',
  'WRONG_DIRECTION',
  'START_POINT_MISMATCH',
  'END_POINT_MISMATCH',
  'SHAPE_MISMATCH',
  'STROKE_TOO_SHORT',
  'STROKE_TOO_LONG',
  'INSUFFICIENT_COVERAGE',
]);

/** F-21 caps: max submitted strokes and total pointer samples. */
const MAX_USER_STROKES = 64;
const MAX_USER_STROKE_POINTS = 50_000;

/**
 * Attempt payload validator (PRD section 20.6 server validation).
 * Enforces stroke index bounds/uniqueness, error-code allow-list and
 * result-vs-summary consistency (including exact PASSED coverage).
 *
 * Scores and pass/fail flags are client-side practice feedback per ADR-002:
 * this validator checks structural consistency of the submitted summary, it
 * does NOT re-verify stroke geometry server-side (geometry re-verification
 * lives in PracticeService under SERVER_EVAL_VERIFY / F-01).
 */
@Injectable()
export class PracticeValidator {
  validate(dto: CreateAttemptDto | CreateAttemptRequestInput): void {
    const errors: string[] = [];

    if (dto.passedStrokes > dto.totalStrokes) {
      errors.push('passedStrokes must not exceed totalStrokes');
    }

    if (dto.strokeResults.length > dto.totalStrokes) {
      errors.push('strokeResults must not exceed totalStrokes');
    }

    const seen = new Set<number>();
    let passedFromResults = 0;
    let failedFromResults = 0;

    for (const stroke of dto.strokeResults) {
      if (stroke.strokeIndex >= dto.totalStrokes) {
        errors.push(`strokeIndex ${stroke.strokeIndex} is out of bounds`);
      }
      if (seen.has(stroke.strokeIndex)) {
        errors.push(`duplicate strokeIndex ${stroke.strokeIndex}`);
      }
      seen.add(stroke.strokeIndex);

      if (stroke.passed) {
        passedFromResults += 1;
      } else {
        failedFromResults += 1;
      }

      for (const code of stroke.errors) {
        if (!STROKE_ERROR_CODES.has(code)) {
          errors.push(`unknown stroke error code: ${code}`);
        }
      }

      if (stroke.passed && stroke.errors.length > 0) {
        errors.push(`stroke ${stroke.strokeIndex} is marked passed but carries errors`);
      }
    }

    // Cross-check summary vs strokeResults when full coverage is claimed
    if (dto.strokeResults.length === dto.totalStrokes) {
      if (passedFromResults !== dto.passedStrokes) {
        errors.push(
          `passedStrokes (${dto.passedStrokes}) does not match passed strokeResults (${passedFromResults})`,
        );
      }
      if (failedFromResults !== dto.mistakeCount) {
        errors.push(
          `mistakeCount (${dto.mistakeCount}) does not match failed strokeResults (${failedFromResults})`,
        );
      }
    }

    this.validateResultConsistency(dto, errors, seen);

    // NOTE (ADR-002): Stroke scores and pass/fail decisions are computed
    // client-side as practice feedback. This validator enforces structural
    // consistency (bounds, uniqueness, summary agreement) but does NOT
    // re-evaluate geometry. Server treats these as client-reported metrics.

    if (errors.length > 0) {
      throw new BadRequestException({
        code: 'INVALID_STROKE_RESULTS',
        message: 'Attempt payload failed validation',
        details: errors.map((message) => ({ message })),
      });
    }
  }

  /**
   * F-21: validate raw userStrokes trajectories when present.
   * - Each point: x,y in [0,1] (normalized contract), pressure in [0,1]
   *   when provided, timestamps non-negative.
   * - Size caps: <= 64 strokes, <= 50_000 total points.
   * Rejects with USER_STROKES_OUT_OF_RANGE / USER_STROKES_TOO_LARGE.
   */
  validateUserStrokes(userStrokes: UserStrokeDto[] | undefined): void {
    if (!userStrokes?.length) return;

    if (userStrokes.length > MAX_USER_STROKES) {
      throw new BadRequestException({
        code: 'USER_STROKES_TOO_LARGE',
        message: `userStrokes must not exceed ${MAX_USER_STROKES} strokes (got ${userStrokes.length})`,
      });
    }

    let totalPoints = 0;
    for (const [strokeIndex, stroke] of userStrokes.entries()) {
      totalPoints += stroke.points.length;
      for (const [pointIndex, point] of stroke.points.entries()) {
        const where = `userStrokes[${strokeIndex}].points[${pointIndex}]`;
        if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) {
          throw new BadRequestException({
            code: 'USER_STROKES_OUT_OF_RANGE',
            message: `${where} x/y must be in [0,1] (got x=${point.x}, y=${point.y})`,
          });
        }
        if (point.pressure !== undefined && (point.pressure < 0 || point.pressure > 1)) {
          throw new BadRequestException({
            code: 'USER_STROKES_OUT_OF_RANGE',
            message: `${where} pressure must be in [0,1] (got ${point.pressure})`,
          });
        }
        if (point.timestamp < 0) {
          throw new BadRequestException({
            code: 'USER_STROKES_OUT_OF_RANGE',
            message: `${where} timestamp must be non-negative (got ${point.timestamp})`,
          });
        }
      }
      if (stroke.startedAt !== undefined && stroke.startedAt < 0) {
        throw new BadRequestException({
          code: 'USER_STROKES_OUT_OF_RANGE',
          message: `userStrokes[${strokeIndex}].startedAt must be non-negative`,
        });
      }
      if (stroke.endedAt !== undefined && stroke.endedAt < 0) {
        throw new BadRequestException({
          code: 'USER_STROKES_OUT_OF_RANGE',
          message: `userStrokes[${strokeIndex}].endedAt must be non-negative`,
        });
      }
    }

    if (totalPoints > MAX_USER_STROKE_POINTS) {
      throw new BadRequestException({
        code: 'USER_STROKES_TOO_LARGE',
        message:
          `userStrokes must not exceed ${MAX_USER_STROKE_POINTS} total points ` +
          `(got ${totalPoints})`,
      });
    }
  }

  /**
   * Result enum must agree with the submitted summary (PRD section 20.6).
   * PASS_THRESHOLD defaults to 70 per PRD section 17.9 and is configurable.
   *
   * PASSED additionally requires exact stroke coverage: strokeResults.length
   * must equal totalStrokes and every index 0..totalStrokes-1 must be present
   * exactly once (gaps and duplicates are both rejected).
   */
  private validateResultConsistency(
    dto: CreateAttemptDto | CreateAttemptRequestInput,
    errors: string[],
    seen: ReadonlySet<number>,
  ): void {
    const threshold = Number(process.env.PASS_THRESHOLD ?? 70);
    const allPassed = dto.passedStrokes === dto.totalStrokes;
    const scorePassed = dto.overallScore >= threshold;

    switch (dto.result) {
      case 'PASSED': {
        // Require full per-stroke coverage so a PASSED attempt cannot ship
        // with an empty or partial strokeResults array.
        if (dto.strokeResults.length !== dto.totalStrokes) {
          errors.push(
            `result PASSED requires exactly ${dto.totalStrokes} strokeResults (got ${dto.strokeResults.length})`,
          );
        } else {
          for (let index = 0; index < dto.totalStrokes; index += 1) {
            if (!seen.has(index)) {
              errors.push(`result PASSED requires strokeIndex ${index} to be present`);
            }
          }
        }

        if (!allPassed || !scorePassed || dto.mistakeCount > 0) {
          errors.push(
            'result PASSED requires all strokes passed, zero mistakes and overallScore >= pass threshold',
          );
        }
        break;
      }
      case 'INCOMPLETE':
        if (dto.strokeResults.length >= dto.totalStrokes) {
          errors.push('result INCOMPLETE requires fewer strokeResults than totalStrokes');
        }
        break;
      case 'NEEDS_IMPROVEMENT':
        // length <= totalStrokes and index uniqueness are enforced in the
        // main loop; only reject the fully-passing contradiction here.
        if (allPassed && scorePassed && dto.mistakeCount === 0) {
          errors.push('result NEEDS_IMPROVEMENT is inconsistent with a fully passing attempt');
        }
        break;
    }
  }
}
