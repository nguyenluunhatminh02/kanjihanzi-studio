import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthRepository } from './auth.repository';
import { PasswordService } from './password.service';
import { RateLimitGuard } from './rate-limit.guard';
import { SessionAuthGuard } from './session-auth.guard';
import {
  SESSION_CONFIG,
  SessionService,
  sessionConfigFromEnv,
} from './session.service';

/**
 * Auth Module (PRD sections 18.3, 20.2, 22.1).
 * Registration, login, logout and session refresh only.
 * Current-profile endpoints live in UsersModule (PRD section 18.3).
 * Exports SessionAuthGuard so other modules can protect their routes.
 */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRepository,
    PasswordService,
    SessionService,
    SessionAuthGuard,
    RateLimitGuard,
    {
      provide: SESSION_CONFIG,
      useFactory: sessionConfigFromEnv,
    },
  ],
  exports: [AuthService, SessionService, SessionAuthGuard],
})
export class AuthModule {}
