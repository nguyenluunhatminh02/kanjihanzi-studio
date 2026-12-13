/**
 * Zod schemas for sentence-practice endpoints.
 * - POST /sentence-practice/analyze
 * - POST /sentence-practice/:sessionId/complete
 */

import { z } from 'zod';
import type {
  SentenceCharacterPracticeStatus,
  SentencePracticeLanguage,
  SentencePracticeScriptVariant,
} from '../sentence-practice';

/** Maximum input length accepted by the analyze endpoint. */
export const SENTENCE_PRACTICE_MAX_TEXT_LENGTH = 2000;

export const sentencePracticeLanguageSchema = z.enum([
  'ja',
  'zh',
] as const satisfies readonly SentencePracticeLanguage[]);

export const sentencePracticeScriptVariantSchema = z.enum([
  'JAPANESE_KANJI',
  'CHINESE_SIMPLIFIED',
  'CHINESE_TRADITIONAL',
] as const satisfies readonly SentencePracticeScriptVariant[]);

export const sentenceCharacterPracticeStatusSchema = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
  'NEEDS_REVIEW',
  'UNSUPPORTED',
] as const satisfies readonly SentenceCharacterPracticeStatus[]);

/** POST /sentence-practice/analyze request body. */
export const analyzeSentenceRequestSchema = z
  .object({
    text: z.string().min(1).max(SENTENCE_PRACTICE_MAX_TEXT_LENGTH),
    language: sentencePracticeLanguageSchema,
    scriptVariant: sentencePracticeScriptVariantSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    // Japanese practice uses JAPANESE_KANJI; Chinese uses simplified or
    // traditional. Reject mismatched language/script combinations early.
    const valid =
      value.language === 'ja'
        ? value.scriptVariant === 'JAPANESE_KANJI'
        : value.scriptVariant !== 'JAPANESE_KANJI';
    if (!valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scriptVariant'],
        message: `scriptVariant does not match language "${value.language}"`,
      });
    }
  });

/** POST /sentence-practice/:sessionId/complete request body. */
export const completeSentencePracticeRequestSchema = z
  .object({
    characterStatuses: z
      .array(
        z
          .object({
            position: z.number().int().min(0),
            practiceStatus: sentenceCharacterPracticeStatusSchema,
          })
          .strict(),
      )
      .max(SENTENCE_PRACTICE_MAX_TEXT_LENGTH)
      .optional(),
  })
  .strict();
