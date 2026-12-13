import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserProfile } from '@kanjihanzi/shared';

/**
 * Extract the authenticated user attached by SessionAuthGuard.
 * Usage: @CurrentUser() user: UserProfile  or  @CurrentUser('id') id: string
 */
export const CurrentUser = createParamDecorator(
  (data: keyof UserProfile | undefined, ctx: ExecutionContext): unknown => {
    const request = ctx.switchToHttp().getRequest<{ user?: UserProfile }>();
    const user = request.user;
    return data && user ? user[data] : user;
  },
);
