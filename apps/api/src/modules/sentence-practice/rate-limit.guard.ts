import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { RATE_LIMIT_STORE, type RateLimitStore } from '../rate-limit/rate-limit-store';
import { SENTENCE_RATE_LIMIT_KEY, type SentenceRateLimitConfig } from './rate-limit.decorator';

/**
 * Fixed-window rate limiter for sentence-practice routes.
 * Keyed by route + IP so public analyze cannot be spammed (PRD 20.1).
 *
 * Counters live in the shared RateLimitStore: Redis (key `ratelimit:<key>`)
 * when REDIS_URL is set and reachable, otherwise a process-local Map.
 * When Redis fails mid-request the store logs a warning and counts that
 * request in memory so the API stays up.
 */
@Injectable()
export class SentencePracticeRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(RATE_LIMIT_STORE) private readonly store: RateLimitStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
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

    const { count, resetAt } = await this.store.increment(key, config.windowMs);

    if (count > config.limit) {
      const now = Date.now();
      const retryAfter = Math.max(1, Math.ceil((resetAt - now) / 1000));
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
}
