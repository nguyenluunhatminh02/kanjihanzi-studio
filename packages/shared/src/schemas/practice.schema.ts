/**
 * Zod schema for POST /practice/attempts (PRD section 20.6).
 * Mirrors CreateAttemptRequest with range and consistency checks
 * required by server validation rules.
 */

import { z } from 'zod';
import type { PracticeMode, PracticeResult } from '../domain/types';
import type { StrokeErrorCode } from '../domain/stroke';

export const practiceModeSchema = z.enum([
  'TRACE',
  'FREEHAND',
  'REVIEW',
] as const satisfies readonly PracticeMode[]);

export const practiceResultSchema = z.enum([
  'PASSED',
  'NEEDS_IMPROVEMENT',
  'INCOMPLETE',
] as const satisfies readonly PracticeResult[]);

export const strokeErrorCodeSchema = z.enum([
  'WRONG_ORDER',
  'WRONG_DIRECTION',
  'START_POINT_MISMATCH',
  'END_POINT_MISMATCH',
  'SHAPE_MISMATCH',
  'STROKE_TOO_SHORT',
  'STROKE_TOO_LONG',
  'INSUFFICIENT_COVERAGE',
] as const satisfies readonly StrokeErrorCode[]);

const uuidSchema = z.string().uuid();

const strokeEvaluationMetricsSchema = z
  .object({
    startDistance: z.number().nonnegative().optional(),
    endDistance: z.number().nonnegative().optional(),
    trajectoryDistance: z.number().nonnegative().optional(),
    directionSimilarity: z.number().min(0).max(1).optional(),
    lengthRatio: z.number().nonnegative().optional(),
    coverage: z.number().min(0).max(1).optional(),
  })
  .strict();

const attemptStrokeResultSchema = z
  .object({
    strokeIndex: z.number().int().min(0),
    score: z.number().min(0).max(100),
    passed: z.boolean(),
    errors: z.array(strokeErrorCodeSchema),
    metrics: strokeEvaluationMetricsSchema.optional(),
  })
  .strict();

/** Range and cross-field rules from PRD section 20.6 server validation. */
export const createAttemptRequestSchema = z
  .object({
    idempotencyKey: uuidSchema,
    characterId: uuidSchema,
    lessonId: uuidSchema.optional(),
    mode: practiceModeSchema,
    datasetVersion: z.string().min(1).max(64),
    algorithmVersion: z.string().min(1).max(64),
    totalStrokes: z.number().int().min(1).max(64),
    passedStrokes: z.number().int().min(0),
    mistakeCount: z.number().int().min(0),
    overallScore: z.number().min(0).max(100),
    durationMs: z.number().int().min(0),
    result: practiceResultSchema,
    strokeResults: z.array(attemptStrokeResultSchema).max(64),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.passedStrokes > value.totalStrokes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['passedStrokes'],
        message: 'passedStrokes must not exceed totalStrokes',
      });
    }

    if (value.strokeResults.length > value.totalStrokes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['strokeResults'],
        message: 'strokeResults must not exceed totalStrokes',
      });
    }

    // strokeIndex uniqueness + bounds for ALL non-empty strokeResults.
    const seenIndexes = new Set<number>();
    for (const [position, stroke] of value.strokeResults.entries()) {
      if (seenIndexes.has(stroke.strokeIndex)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['strokeResults', position, 'strokeIndex'],
          message: 'strokeIndex values must be unique',
        });
      }
      seenIndexes.add(stroke.strokeIndex);

      if (stroke.strokeIndex >= value.totalStrokes) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['strokeResults', position, 'strokeIndex'],
          message: 'strokeIndex must be within expected bounds',
        });
      }
    }

    // PASSED requires exact coverage: length === totalStrokes and every
    // index 0..totalStrokes-1 present exactly once (gaps and duplicates
    // both rejected). Mirrors the API PracticeValidator.
    if (value.result === 'PASSED') {
      if (value.strokeResults.length !== value.totalStrokes) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['strokeResults'],
          message: `result PASSED requires exactly ${value.totalStrokes} strokeResults`,
        });
      } else {
        for (let index = 0; index < value.totalStrokes; index += 1) {
          if (!seenIndexes.has(index)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['strokeResults'],
              message: `result PASSED requires strokeIndex ${index} to be present`,
            });
          }
        }
      }
    }
  });

export type CreateAttemptRequestInput = z.infer<typeof createAttemptRequestSchema>;
