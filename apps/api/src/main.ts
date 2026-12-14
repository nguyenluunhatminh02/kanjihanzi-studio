import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const helmet = require('helmet');
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  // Global prefix with health route excluded
  app.setGlobalPrefix('api/v1', {
    exclude: ['health', 'health/ready'],
  });

  // CORS configuration from environment (F-19: trim + drop empty entries)
  const corsOrigins =
    process.env.CORS_ORIGINS?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean) || ['http://localhost:3000'];
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Sentence-Guest-Token', 'X-Request-Id'],
  });

  // Honor X-Forwarded-For from reverse proxies so rate limits key on real client IP.
  // Nest wraps Express; cast to access the underlying app.set('trust proxy', ...).
  (app as unknown as { set(key: string, value: unknown): void }).set('trust proxy', 1);

  // Security headers (H-8: CSP, HSTS, frame protection, etc.)
  app.use(helmet());

  // Fail fast if SESSION_SECRET is missing — without it signed cookies are
  // silently unsigned (common-layer M5).
  if (!process.env.SESSION_SECRET) {
    logger.error('SESSION_SECRET environment variable is required');
    process.exit(1);
  }

  // Cookie parser middleware
  app.use(cookieParser(process.env.SESSION_SECRET));

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        // Kept true: many controllers use raw @Query strings with manual
        // Number() coercion. Disabling requires explicit @Type() on every
        // query DTO first (tracked as Phase 3 follow-up).
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global interceptors
  app.useGlobalInterceptors(new RequestIdInterceptor(), new LoggingInterceptor());

  // Swagger documentation — disabled in production unless explicitly re-enabled
  // with ENABLE_SWAGGER=true (security-review F5: do not expose API docs publicly).
  const swaggerEnabled =
    process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true';

  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('KanjiHanzi Studio API')
      .setDescription('API for learning Japanese Kanji and Chinese Hanzi')
      .setVersion('1.0')
      .addCookieAuth('kh_session')
      .addApiKey(
        {
          type: 'apiKey',
          name: 'Idempotency-Key',
          in: 'header',
          description: 'Idempotency key for POST requests',
        },
        'idempotency',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.PORT || 4000;
  await app.listen(port);
  logger.log(`Application is running on: http://localhost:${port}`);
  if (swaggerEnabled) {
    logger.log(`Swagger documentation: http://localhost:${port}/docs`);
  } else {
    logger.log('Swagger documentation disabled (production; set ENABLE_SWAGGER=true to enable)');
  }
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
