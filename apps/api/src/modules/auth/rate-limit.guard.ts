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
import { RATE_LIMIT_KEY, RateLimitConfig } from './rate-limit.decorator';

/**
 * Fixed-window rate limiter for auth routes (PRD sections 22.1, 22.4).
 * Counters live in the shared RateLimitStore (Redis when REDIS_URL is set
 * and reachable, otherwise an in-process Map) so limits hold across
 * instances when Redis is configured.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(RATE_LIMIT_STORE) private readonly store: RateLimitStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const config = this.reflector.getAllAndOverride<RateLimitConfig | undefined>(RATE_LIMIT_KEY, [
      context.getClass(),
      context.getHandler(),
    ]);
    if (!config) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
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
