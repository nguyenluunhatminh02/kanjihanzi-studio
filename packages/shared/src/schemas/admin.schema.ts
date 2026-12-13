/**
 * Zod schemas for Admin CMS forms (PRD sections 11.1–11.2, 20.9, 29.1).
 * Used by apps/web admin character and lesson editors.
 * Runtime dependency: zod only.
 */

import { z } from "zod";

/** Language track codes supported by the platform. */
export const languageCodeSchema = z.enum(["ja", "zh"]);

/** Script identity; Unicode equality does not imply linguistic equivalence. */
export const scriptVariantSchema = z.enum([
  "JAPANESE_KANJI",
  "CHINESE_SIMPLIFIED",
  "CHINESE_TRADITIONAL",
]);

/** Content publication lifecycle for tracks and lessons. */
export const contentStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);

/** Reading categories for character_readings. */
export const readingTypeSchema = z.enum([
  "ONYOMI",
  "KUNYOMI",
  "PINYIN",
  "ZHUYIN",
  "OTHER",
]);

/** One repeatable reading row on the character form. */
export const characterReadingInputSchema = z.object({
  type: readingTypeSchema,
  value: z
    .string()
    .trim()
    .min(1, "Reading value is required")
    .max(255, "Reading must be at most 255 characters"),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be at most 1000 characters")
    .optional()
    .or(z.literal("")),
});

export type CharacterReadingInput = z.infer<typeof characterReadingInputSchema>;

/** One repeatable meaning row on the character form. */
export const characterMeaningInputSchema = z.object({
  meaning: z
    .string()
    .trim()
    .min(1, "Meaning is required")
    .max(1000, "Meaning must be at most 1000 characters"),
  language: z
    .string()
    .trim()
    .min(2, "Language code is required")
    .max(10, "Language code must be at most 10 characters"),
});

export type CharacterMeaningInput = z.infer<typeof characterMeaningInputSchema>;

/** One curriculum mapping row (FR-015). */
export const curriculumMappingInputSchema = z.object({
  trackId: z.string().uuid("Select a learning track"),
  levelId: z.string().uuid("Select a level"),
  curriculumVersion: z
    .string()
    .trim()
    .min(1, "Curriculum version is required")
    .max(50, "Curriculum version must be at most 50 characters"),
  classification: z
    .string()
    .trim()
    .min(1, "Classification is required")
    .max(50, "Classification must be at most 50 characters"),
});

export type CurriculumMappingInput = z.infer<
  typeof curriculumMappingInputSchema
>;

/**
 * Create-character form values.
 * `strokeCount` is a string in the form state (HTML number input) and is
 * coerced to a positive integer by the schema.
 */
export const createCharacterFormSchema = z.object({
  glyph: z
    .string()
    .trim()
    .min(1, "Glyph is required")
    .max(16, "Glyph must be at most 16 characters"),
  unicodeSequence: z
    .string()
    .trim()
    .min(1, "Unicode sequence is required")
    .max(255, "Unicode sequence must be at most 255 characters")
    .regex(
      /^U\+[0-9A-Fa-f]{4,6}( U\+[0-9A-Fa-f]{4,6})*$/,
      "Use code points like U+65E5 (space-separated for sequences)"
    ),
  languageCode: languageCodeSchema,
  scriptVariant: scriptVariantSchema,
  strokeCount: z.coerce
    .number({ invalid_type_error: "Stroke count is required" })
    .int("Stroke count must be a whole number")
    .min(1, "Stroke count must be at least 1")
    .max(100, "Stroke count must be at most 100"),
  meaningSummary: z
    .string()
    .trim()
    .max(2000, "Summary must be at most 2000 characters")
    .optional()
    .or(z.literal("")),
  radical: z
    .string()
    .trim()
    .max(255, "Radical must be at most 255 characters")
    .optional()
    .or(z.literal("")),
  writingStandard: z
    .string()
    .trim()
    .max(100, "Writing standard must be at most 100 characters")
    .optional()
    .or(z.literal("")),
  status: contentStatusSchema.default("DRAFT"),
  readings: z
    .array(characterReadingInputSchema)
    .min(1, "Add at least one reading")
    .max(50, "At most 50 readings"),
  meanings: z
    .array(characterMeaningInputSchema)
    .min(1, "Add at least one meaning")
    .max(50, "At most 50 meanings"),
  curriculumMappings: z
    .array(curriculumMappingInputSchema)
    .max(20, "At most 20 curriculum mappings"),
});

export type CreateCharacterFormValues = z.input<
  typeof createCharacterFormSchema
>;
export type CreateCharacterFormParsed = z.output<
  typeof createCharacterFormSchema
>;

/** Edit-character form: same shape as create; id is carried outside the form. */
export const updateCharacterFormSchema = createCharacterFormSchema;

export type UpdateCharacterFormValues = CreateCharacterFormValues;

/** Create-lesson form values. */
export const createLessonFormSchema = z.object({
  levelId: z.string().uuid("Select a level"),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be at most 200 characters"),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be at most 2000 characters")
    .optional()
    .or(z.literal("")),
  sortOrder: z.coerce
    .number({ invalid_type_error: "Sort order is required" })
    .int("Sort order must be a whole number")
    .min(0, "Sort order must be non-negative")
    .max(10000, "Sort order must be at most 10000"),
  estimatedMinutes: z
    .union([
      z.coerce
        .number({ invalid_type_error: "Estimated minutes must be a number" })
        .int("Estimated minutes must be a whole number")
        .min(1, "Estimated minutes must be at least 1")
        .max(600, "Estimated minutes must be at most 600"),
      z.literal(""),
    ])
    .optional(),
  status: contentStatusSchema.default("DRAFT"),
});

export type CreateLessonFormValues = z.input<typeof createLessonFormSchema>;
export type CreateLessonFormParsed = z.output<typeof createLessonFormSchema>;

/** Edit-lesson form: levelId remains optional so a lesson can be moved. */
export const updateLessonFormSchema = createLessonFormSchema.extend({
  levelId: z.string().uuid("Select a level"),
});

export type UpdateLessonFormValues = z.input<typeof updateLessonFormSchema>;

/** One character assignment row with explicit order. */
export const lessonCharacterAssignmentSchema = z.object({
  characterId: z.string().uuid(),
  glyph: z.string().min(1),
  sortOrder: z
    .number()
    .int()
    .min(0, "Sort order must be non-negative"),
});

export type LessonCharacterAssignment = z.infer<
  typeof lessonCharacterAssignmentSchema
>;
