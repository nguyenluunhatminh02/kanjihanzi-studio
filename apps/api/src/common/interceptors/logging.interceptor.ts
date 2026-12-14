import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const requestId: string = (request as { id?: string }).id ?? '-';
    const now = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const response = context.switchToHttp().getResponse();
          const statusCode = response.statusCode;
          const duration = Date.now() - now;
          this.logger.log(`${requestId} ${method} ${url} ${statusCode} ${duration}ms`);
        },
        error: (err: unknown) => {
          const duration = Date.now() - now;
          const status =
            err && typeof err === 'object' && 'getStatus' in err
              ? (err as { getStatus(): number }).getStatus()
              : 500;
          this.logger.warn(`${requestId} ${method} ${url} ${status} ${duration}ms ERROR`);
        },
      }),
    );
  }
}
