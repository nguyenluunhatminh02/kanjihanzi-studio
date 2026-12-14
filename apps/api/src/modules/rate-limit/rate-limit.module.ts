import { Global, Module } from '@nestjs/common';
import { RATE_LIMIT_STORE, createRateLimitStore } from './rate-limit-store';

/**
 * Global rate-limit infrastructure module.
 * Exposes a single store singleton (Redis when REDIS_URL is reachable,
 * otherwise in-memory) so auth and sentence-practice guards share counters
 * without per-module copies.
 */
@Global()
@Module({
  providers: [
    {
      provide: RATE_LIMIT_STORE,
      useFactory: createRateLimitStore,
    },
  ],
  exports: [RATE_LIMIT_STORE],
})
export class RateLimitModule {}
