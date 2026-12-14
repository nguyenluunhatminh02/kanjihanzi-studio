import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { SENTENCE_RATE_LIMIT_KEY, type SentenceRateLimitConfig } from './rate-limit.decorator';

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 50_000;

/**
 * Fixed-window in-memory rate limiter for sentence-practice routes.
 * Keyed by route + IP so public analyze cannot be spammed (PRD 20.1).
 *
 * Known limitation: single-instance only.
 * Buckets live in a process-local `Map`, so limits are per Node process:
 * - two API instances each allow the full limit (N instances ≈ N× the limit),
 * - restarting the process resets all buckets,
 * - horizontal scaling or serverless cold starts will not share counters.
 * This is acceptable for a single-instance MVP deploy. Before running multiple
 * instances, replace the store with a shared backend (e.g. Redis via
 * `ioredis`/`nestjs-rate-limiter`, or enforce limits at the gateway/nginx/
 * Cloudflare layer) so the window state is global. No Redis implementation
 * is wired in this repo yet (compose ships an optional Redis profile only).
 */
@Injectable()
export class SentencePracticeRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const config = this.reflector.getAllAndOverride<SentenceRateLimitConfig | undefined>(
      SENTENCE_RATE_LIMIT_KEY,
      [context.getClass(), context.getHandler()],
    );
    if (!config) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    // Key only on Express's resolved IP (honors trust proxy). Never prefer the
    // raw X-Forwarded-For header — clients can spoof it to bypass rate limits.
    const ip: string = request.ip || request.socket?.remoteAddress || 'unknown';
    const route = `${context.getClass().name}.${context.getHandler().name}`;
    const key = `${route}:${ip}`;
    const now = Date.now();

    this.sweep(now);

    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + config.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;

    if (bucket.count > config.limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      const response: Response = context.switchToHttp().getResponse();
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later',
          timestamp: new Date().toISOString(),
          path: request.url ?? '',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  /** Drop expired buckets once the map grows large enough to matter. */
  private sweep(now: number): void {
    if (this.buckets.size < MAX_BUCKETS) {
      return;
    }
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }
}
