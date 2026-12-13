import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service';
import { SessionService } from '../auth/session.service';

/**
 * Optional session guard: attaches `request.user` when a valid session cookie
 * is present, but never rejects guests. Used by analyze / session reads /
 * complete so guest sessions (userId null) remain usable.
 */
@Injectable()
export class OptionalSessionAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.sessions.readToken(request);
    const user = await this.authService.resolveSessionUser(token);
    if (user) {
      request.user = user;
    }
    return true;
  }
}
