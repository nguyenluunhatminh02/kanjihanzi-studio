import { Injectable } from '@nestjs/common';
import type {
  AttemptDetail,
  AttemptStrokeResult,
  CharacterAttemptHistory,
  CreateAttemptResponse,
  PracticeAttemptRecord,
} from '@kanjihanzi/shared';
import type { WritingAttempt, WritingAttemptStroke } from '@prisma/client';

/**
 * Maps Prisma rows to API DTOs (PRD section 20.6).
 * Keeps controller/service free of persistence shape details.
 */
@Injectable()
export class PracticeMapper {
  toAttemptRecord(attempt: WritingAttempt): PracticeAttemptRecord {
    return {
      id: attempt.id,
      idempotencyKey: attempt.idempotencyKey,
      characterId: attempt.characterId,
      lessonId: attempt.lessonId ?? undefined,
      mode: attempt.attemptMode,
      datasetVersion: attempt.datasetVersion,
      algorithmVersion: attempt.algorithmVersion,
      totalStrokes: attempt.totalStrokes,
      passedStrokes: attempt.passedStrokes,
      mistakeCount: attempt.mistakeCount,
      overallScore: Number(attempt.overallScore),
      durationMs: attempt.durationMs,
      result: attempt.result,
      evaluationSource: attempt.evaluationSource as PracticeAttemptRecord['evaluationSource'],
      createdAt: attempt.createdAt.toISOString(),
    };
  }

  toAttemptDetail(attempt: WritingAttempt & { strokes: WritingAttemptStroke[] }): AttemptDetail {
    return {
      ...this.toAttemptRecord(attempt),
      strokeResults: attempt.strokes.map((stroke) => this.toStrokeResult(stroke)),
    };
  }

  toStrokeResult(stroke: WritingAttemptStroke): AttemptStrokeResult {
    return {
      strokeIndex: stroke.strokeIndex,
      score: Number(stroke.score),
      passed: stroke.passed,
      errors: ((stroke.errorCodes as string[]) ?? []) as AttemptStrokeResult['errors'],
      metrics: stroke.metrics as AttemptStrokeResult['metrics'],
    };
  }

  toCreateResponse(
    attemptId: string,
    result: WritingAttempt['result'],
    overallScore: number | WritingAttempt['overallScore'],
    saved: boolean,
  ): CreateAttemptResponse {
    return {
      id: attemptId,
      result,
      overallScore: Number(overallScore),
      saved,
    };
  }

  toCharacterHistory(characterId: string, attempts: WritingAttempt[]): CharacterAttemptHistory {
    const records = attempts.map((attempt) => this.toAttemptRecord(attempt));
    const bestScore = records.reduce((best, record) => Math.max(best, record.overallScore), 0);
    return {
      characterId,
      attempts: records,
      bestScore,
      practiceCount: records.length,
    };
  }
}
