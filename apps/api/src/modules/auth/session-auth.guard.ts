import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { UserProfile } from '@kanjihanzi/shared';
import { ApiHttpException } from './api-http.exception';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

declare module 'express' {
  interface Request {
    /** Populated by SessionAuthGuard for downstream guards/decorators. */
    user?: UserProfile;
  }
}

/**
 * Full authentication guard (PRD section 22.1): reads the signed session
 * cookie, resolves it server-side and attaches the profile to `request.user`.
 * Use before common SessionGuard/AdminGuard checks that read `request.user`.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.sessions.readToken(request);
    const user = await this.authService.resolveSessionUser(token);
    if (!user) {
      throw new ApiHttpException(
        401,
        'UNAUTHORIZED',
        'Authentication required',
      );
    }
    request.user = user;
    return true;
  }
}
