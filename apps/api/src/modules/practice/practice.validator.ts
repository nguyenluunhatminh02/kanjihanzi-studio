import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateAttemptRequestInput } from '@kanjihanzi/shared';
import type { CreateAttemptDto } from './dto/create-attempt.dto';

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

/**
 * Attempt payload validator (PRD section 20.6 server validation).
 * Enforces stroke index bounds/uniqueness, error-code allow-list and
 * result-vs-summary consistency. Never inspects raw pointer trajectories.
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
        errors.push(
          `stroke ${stroke.strokeIndex} is marked passed but carries errors`,
        );
      }
    }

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

    this.validateResultConsistency(dto, errors);

    if (errors.length > 0) {
      throw new BadRequestException({
        code: 'INVALID_STROKE_RESULTS',
        message: 'Attempt payload failed validation',
        details: errors.map((message) => ({ message })),
      });
    }
  }

  /**
   * Result enum must agree with the submitted summary (PRD section 20.6).
   * PASS_THRESHOLD defaults to 70 per PRD section 17.9 and is configurable.
   */
  private validateResultConsistency(
    dto: CreateAttemptDto | CreateAttemptRequestInput,
    errors: string[],
  ): void {
    const threshold = Number(process.env.PASS_THRESHOLD ?? 70);
    const allPassed = dto.passedStrokes === dto.totalStrokes;
    const scorePassed = dto.overallScore >= threshold;

    switch (dto.result) {
      case 'PASSED':
        if (!allPassed || !scorePassed || dto.mistakeCount > 0) {
          errors.push(
            'result PASSED requires all strokes passed, zero mistakes and overallScore >= pass threshold',
          );
        }
        break;
      case 'INCOMPLETE':
        if (dto.strokeResults.length >= dto.totalStrokes) {
          errors.push(
            'result INCOMPLETE requires fewer strokeResults than totalStrokes',
          );
        }
        break;
      case 'NEEDS_IMPROVEMENT':
        if (allPassed && scorePassed && dto.mistakeCount === 0) {
          errors.push(
            'result NEEDS_IMPROVEMENT is inconsistent with a fully passing attempt',
          );
        }
        break;
    }
  }
}