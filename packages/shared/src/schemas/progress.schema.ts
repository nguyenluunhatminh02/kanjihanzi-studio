/**
 * Zod schema for POST /progress/sync (PRD sections 20.7, 23.1–23.3).
 * Bounded batch with client-stable record IDs for deduplication.
 */

import { z } from "zod";

const uuidSchema = z.string().uuid();

const isoDateTimeSchema = z.string().datetime({ offset: true });

/**
 * One guest progress record. `recordId` is the client-generated stable
 * identity used to prevent duplicate import on retry (PRD section 23.3).
 */
export const guestProgressRecordSchema = z
  .object({
    recordId: z.string().min(1).max(128),
    schemaVersion: z.number().int().min(1),
    characterId: uuidSchema,
    practiceCount: z.number().int().min(0),
    successfulCount: z.number().int().min(0),
    bestScore: z.number().min(0).max(100),
    lastPracticedAt: isoDateTimeSchema,
    lessonCompleted: z.boolean(),
    lessonId: uuidSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.successfulCount > value.practiceCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["successfulCount"],
        message: "successfulCount must not exceed practiceCount",
      });
    }
    // lessonId stays optional: guest storage may mark lessons complete without
    // a stable lesson id; the merge rule tolerates its absence (PRD 23.3).
  });

/** Upper bound keeps sync payloads bounded (PRD section 23.2 step 5). */
export const SYNC_BATCH_MAX_RECORDS = 500;

export const syncProgressRequestSchema = z
  .object({
    batchId: uuidSchema,
    records: z
      .array(guestProgressRecordSchema)
      .min(1, "Batch must contain at least one record")
      .max(SYNC_BATCH_MAX_RECORDS),
  })
  .strict()
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const [position, record] of value.records.entries()) {
      if (seen.has(record.recordId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["records", position, "recordId"],
          message: "recordId values must be unique within a batch",
        });
      }
      seen.add(record.recordId);
    }
  });

export type SyncProgressRequestInput = z.infer<
  typeof syncProgressRequestSchema
>;
export type GuestProgressRecordInput = z.infer<
  typeof guestProgressRecordSchema
>;
