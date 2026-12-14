import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Global HTTP exception filter (PRD section 20.1).
 *
 * Object-shaped HttpException responses (ApiHttpException bodies and
 * BadRequestException({ code, message })) are spread to the top level so
 * clients read `code` / `message` directly — matching the ApiError envelope
 * in packages/shared and the integration-test contract. String responses keep
 * the classic { statusCode, message, timestamp } shape.
 *
 * Non-HTTP exceptions (bugs, DB errors) are logged with full stack traces
 * for production observability but return a generic 500 to clients.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : 'Internal server error';

    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException && status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} ${status}: ${exception.message}`,
        exception.stack,
      );
    } else if (!(exception instanceof HttpException)) {
      this.logger.error(
        `${request.method} ${request.url} unhandled: ${exception instanceof Error ? exception.message : String(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      !Array.isArray(exceptionResponse)
    ) {
      response.status(status).json({
        timestamp,
        ...exceptionResponse,
        statusCode: status,
      });
      return;
    }

    response.status(status).json({
      statusCode: status,
      message: exceptionResponse,
      timestamp,
    });
  }
}
