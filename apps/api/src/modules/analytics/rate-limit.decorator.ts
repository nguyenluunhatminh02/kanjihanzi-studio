import { SetMetadata, applyDecorators } from '@nestjs/common';

/** Metadata key carrying the per-route rate-limit configuration. */
export const RATE_LIMIT_KEY = 'rate_limit';

export interface RateLimitConfig {
  /** Maximum requests allowed inside the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

/**
 * Declare a simple fixed-window rate limit for analytics routes (PRD section 20.1).
 * Enforced by AnalyticsRateLimitGuard with an in-memory counter keyed by route + IP.
 */
export function RateLimit(
  limit: number,
  windowMs: number,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    SetMetadata(RATE_LIMIT_KEY, { limit, windowMs } satisfies RateLimitConfig),
  );
}
