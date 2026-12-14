import { Logger } from '@nestjs/common';
import Redis from 'ioredis';

export interface RateLimitResult {
  /** Requests counted in the current window (1-based). */
  count: number;
  /** Epoch ms when the current fixed window resets. */
  resetAt: number;
}

/**
 * Pluggable fixed-window counter backend shared by HTTP rate-limit guards.
 * Implementations must be safe to call on every guarded request.
 */
export interface RateLimitStore {
  /** Atomically bump the counter for `key` and return the window state. */
  increment(key: string, windowMs: number): Promise<RateLimitResult>;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 50_000;
const REDIS_KEY_PREFIX = 'ratelimit:';

/** Injection token for the shared rate-limit store provider. */
export const RATE_LIMIT_STORE = Symbol('RATE_LIMIT_STORE');

/**
 * Process-local fixed-window store (the pre-Redis behaviour).
 * Keys live in a Map; expired buckets are swept once the map grows large.
 */
export class InMemoryStore implements RateLimitStore {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly maxBuckets: number = MAX_BUCKETS) {}

  increment(key: string, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    this.sweep(now);

    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;

    return Promise.resolve({ count: bucket.count, resetAt: bucket.resetAt });
  }

  /** Drop expired buckets once the map grows large enough to matter. */
  private sweep(now: number): void {
    if (this.buckets.size < this.maxBuckets) {
      return;
    }
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }
}

/**
 * Shared Redis-backed store (key pattern `ratelimit:<key>`).
 * Uses INCR + PTTL in a MULTI, setting PEXPIRE on first hit of a window.
 * Any Redis failure logs a warning and falls back to an in-memory bucket
 * for that request so the API never crashes when Redis is down.
 */
export class RedisStore implements RateLimitStore {
  private readonly logger = new Logger(RedisStore.name);
  private readonly fallback = new InMemoryStore();

  constructor(private readonly redis: Redis) {}

  async increment(key: string, windowMs: number): Promise<RateLimitResult> {
    const redisKey = `${REDIS_KEY_PREFIX}${key}`;
    try {
      const replies = await this.redis.multi().incr(redisKey).pttl(redisKey).exec();
      if (!replies) {
        throw new Error('redis multi returned no replies');
      }
      const [incrErr, countRaw] = replies[0];
      const [pttlErr, ttlRaw] = replies[1];
      if (incrErr) {
        throw incrErr;
      }
      if (pttlErr) {
        throw pttlErr;
      }

      const count = Number(countRaw);
      let ttl = Number(ttlRaw);
      if (ttl < 0) {
        // Fresh key (or lost TTL): arm the fixed window now.
        await this.redis.pexpire(redisKey, windowMs);
        ttl = windowMs;
      }
      return { count, resetAt: Date.now() + ttl };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Redis rate-limit increment failed (${message}); using in-memory fallback`);
      return this.fallback.increment(key, windowMs);
    }
  }
}

/**
 * Pick Redis when REDIS_URL is set and reachable at boot, otherwise the
 * in-memory store. Connection failures never prevent the API from starting.
 */
export async function createRateLimitStore(): Promise<RateLimitStore> {
  const url = process.env.REDIS_URL;
  if (!url) {
    return new InMemoryStore();
  }

  const logger = new Logger('RateLimitStore');
  let redis: Redis | undefined;
  try {
    redis = new Redis(url, {
      lazyConnect: true,
      connectTimeout: 1_000,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    // Avoid unhandled 'error' events crashing the process; RedisStore also
    // catches command errors, this covers background connection errors.
    redis.on('error', (error: Error) => {
      logger.warn(`Redis connection error (${error.message}); rate limits use in-memory fallback`);
    });
    await redis.connect();
    await redis.ping();
    return new RedisStore(redis);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`Redis unreachable at boot (${message}); using in-memory rate limiting`);
    try {
      redis?.disconnect();
    } catch {
      // ignore cleanup failures
    }
    return new InMemoryStore();
  }
}
