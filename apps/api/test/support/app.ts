/**
 * Test application bootstrap.
 *
 * Mirrors src/main.ts (global prefix, cookie parser, validation pipe,
 * exception filter, interceptors) so integration tests exercise the same
 * HTTP surface as the running server, but without binding a fixed port:
 * supertest drives app.getHttpServer() directly.
 */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { LoggingInterceptor } from '../../src/common/interceptors/logging.interceptor';
import { RequestIdInterceptor } from '../../src/common/interceptors/request-id.interceptor';

/** Create and initialize the real application for integration testing. */
export async function createTestApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
  });

  // Same global prefix as main.ts: /api/v1, health checks excluded.
  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'health/ready'],
  });

  app.use(cookieParser(process.env.SESSION_SECRET));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(
    new RequestIdInterceptor(),
    new LoggingInterceptor(),
  );

  // Quiet the interceptor logger noise in test output.
  Logger.overrideLogger(['error', 'warn']);

  await app.init();
  return app;
}
