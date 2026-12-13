import { ExceptionFilter,
  Catch, ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

/**
 * Global HTTP exception filter (PRD section 20.1).
 *
 * Object-shaped HttpException responses (ApiHttpException bodies and
 * BadRequestException({ code, message })) are spread to the top level so
 * clients read `code` / `message` directly — matching the ApiError envelope
 * in packages/shared and the integration-test contract. String responses keep
 * the classic { statusCode, message, timestamp } shape.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    const timestamp = new Date().toISOString();

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      !Array.isArray(exceptionResponse)
    ) {
      // { code, message, details? } or full ApiError body → top-level fields.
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
