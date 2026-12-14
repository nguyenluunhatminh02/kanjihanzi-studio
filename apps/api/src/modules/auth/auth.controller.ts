import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { AuthResponse } from '@kanjihanzi/shared';
import { AuthService, AuthResult } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RateLimit } from './rate-limit.decorator';
import { RateLimitGuard } from './rate-limit.guard';
import { SessionAuthGuard } from './session-auth.guard';
import { SessionService } from './session.service';

/**
 * Auth endpoints (PRD section 20.2): register, login, logout, refresh.
 * Session lives in a signed HttpOnly cookie (PRD section 22.1).
 */
@ApiTags('auth')
@ApiCookieAuth('kh_session')
@UseGuards(RateLimitGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
  ) {}

  /** POST /auth/register — create account and open a session. */
  @Post('register')
  // Env override so local E2E suites (many registers from one IP) are not
  // throttled; production keeps the PRD default of 5/min per IP.
  @RateLimit((() => { const v = Number(process.env.AUTH_REGISTER_RATE_LIMIT ?? 5); return Number.isFinite(v) && v > 0 ? v : 5; })(), 60_000)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create account' })
  @ApiResponse({ status: 201, description: 'Account created; session cookie set' })
  @ApiResponse({ status: 400, description: 'Validation or password policy failure' })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: AuthResponse }> {
    const result = await this.authService.register(body);
    this.applySession(res, result);
    return { data: { user: result.user } };
  }

  /** POST /auth/login — authenticate and open a session. */
  @Post('login')
  @RateLimit(10, 60_000)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate and open a session' })
  @ApiResponse({ status: 200, description: 'Logged in; session cookie set' })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: AuthResponse }> {
    const result = await this.authService.login(body);
    this.applySession(res, result);
    return { data: { user: result.user } };
  }

  /** POST /auth/logout — revoke the session and clear the cookie. */
  @Post('logout')
  @UseGuards(SessionAuthGuard)
  @RateLimit(30, 60_000)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End the current session' })
  @ApiResponse({ status: 200, description: 'Session ended' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): { data: { loggedOut: true } } {
    this.authService.logout(this.sessions.readToken(req));
    this.sessions.clearCookie(res);
    return { data: { loggedOut: true } };
  }

  /** POST /auth/refresh — rotate the session id and renew expiry. */
  @Post('refresh')
  @RateLimit(30, 60_000)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh the current session' })
  @ApiResponse({ status: 200, description: 'Session renewed; cookie rotated' })
  @ApiResponse({ status: 401, description: 'Session missing, invalid or expired' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ data: AuthResponse }> {
    try {
      const result = await this.authService.refresh(this.sessions.readToken(req));
      this.applySession(res, result);
      return { data: { user: result.user } };
    } catch (error) {
      // Expired or invalid session: drop the stale cookie with the error.
      this.sessions.clearCookie(res);
      throw error;
    }
  }

  private applySession(res: Response, result: AuthResult): void {
    this.sessions.setCookie(res, result.sessionToken, result.sessionExpiresAt);
  }
}
