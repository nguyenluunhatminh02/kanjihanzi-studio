/**
 * @kanjihanzi/shared — integration backbone for apps/web and apps/api.
 *
 * Contains:
 * - Domain types (identity, strokes, practice, progress)
 * - REST request/response DTOs (PRD section 20)
 * - API envelopes and error codes
 * - Zod schemas for main request bodies (register, login, create attempt, sync progress)
 *
 * Runtime dependency: zod only.
 */

// Domain
export * from './domain/types';
export * from './domain/stroke';

// API envelopes and error codes
export * from './api/envelope';

// API DTOs
export * from './api/auth';
export * from './api/learning';
export * from './api/characters';
export * from './api/practice';
export * from './api/progress';
export * from './api/review';
export * from './api/admin';
export * from './api/analytics';

// Sentence-to-Handwriting
export * from './sentence-practice';
export * from './sentence';

// Stroke evaluation engine (isomorphic: browser + Node server-side verify)
export * from './evaluators';

// Zod schemas
export * from './schemas/auth.schema';
export * from './schemas/practice.schema';
export * from './schemas/progress.schema';
export * from './schemas/analytics.schema';
export * from './schemas/admin.schema';
export * from './schemas/sentence-practice.schema';
