import {
  Injectable, CanActivate, ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

/**
 * Session guard (PRD section 22.1).
 * Requires an authenticated user on the request.
 * The user object is expected to be attached by upstream auth middleware
 * (cookie session or JWT strategy) before this guard runs.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (!request.user || !request.user.id) {
      throw new UnauthorizedException('Authentication required');
    }
    return true;
  }
}