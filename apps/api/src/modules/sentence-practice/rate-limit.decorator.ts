import { SetMetadata, applyDecorators } from '@nestjs/common';

/** Metadata key carrying the per-route rate-limit configuration. */
export const SENTENCE_RATE_LIMIT_KEY = 'sentence_rate_limit';

export interface SentenceRateLimitConfig {
  /** Maximum requests allowed inside the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

/**
 * Declare a fixed-window rate limit for sentence-practice routes.
 * Enforced by SentencePracticeRateLimitGuard (in-memory, route + IP).
 */
export function SentenceRateLimit(
  limit: number,
  windowMs: number,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    SetMetadata(SENTENCE_RATE_LIMIT_KEY, { limit, windowMs } satisfies SentenceRateLimitConfig),
  );
}
