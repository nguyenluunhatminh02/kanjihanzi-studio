import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiError, ApiErrorCode, ApiErrorDetail } from '@kanjihanzi/shared';

/**
 * HTTP exception carrying the standard error envelope (PRD section 20.1).
 * `path` may be enriched later by the global exception filter; services set it
 * to an empty string because they do not know the request path.
 */
export class ApiHttpException extends HttpException {
  constructor(
    status: HttpStatus,
    code: ApiErrorCode,
    message: string,
    details?: ApiErrorDetail[],
    path = '',
  ) {
    const body: ApiError = {
      statusCode: status,
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
      timestamp: new Date().toISOString(),
      path,
    };
    super(body, status);
  }
}
