import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@kanjihanzi/shared';
import { ApiHttpException } from './api-http.exception';
import { AuthRepository } from './auth.repository';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { normalizeEmail, toAuthUser, toUserProfile } from './user.mapper';

/** Result of register/login: public user plus a fresh signed session token. */
export interface AuthResult extends AuthResponse {
  sessionToken: string;
  sessionExpiresAt: Date;
}

/**
 * Authentication and profile business rules (PRD sections 18.3, 20.2, 22.1).
 * Depends only on injected collaborators — unit-testable without HTTP or DB.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {}

  /** POST /auth/register — normalize email, enforce policy, hash, open session. */
  async register(input: RegisterRequest): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const displayName = input.displayName.trim();
    this.passwords.assertPasswordPolicy(input.password);

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ApiHttpException(
        HttpStatus.CONFLICT,
        'EMAIL_ALREADY_REGISTERED',
        'An account with this email already exists',
      );
    }

    const passwordHash = await this.passwords.hashPassword(input.password);
    const user = await this.users.create({
      email,
      passwordHash,
      displayName,
    });
    const session = this.sessions.create(user.id);
    return {
      user: toAuthUser(user),
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
    };
  }

  /** POST /auth/login — constant-shape failure for unknown email or bad password. */
  async login(input: LoginRequest): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const user = await this.users.findByEmail(email);
    if (!user) {
      await this.passwords.verifyDummy(input.password);
      throw invalidCredentials();
    }

    const valid = await this.passwords.verifyPassword(
      user.passwordHash,
      input.password,
    );
    if (!valid) {
      throw invalidCredentials();
    }
    if (user.status === 'DISABLED') {
      throw new ApiHttpException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_DISABLED',
        'This account has been disabled',
      );
    }

    const session = this.sessions.create(user.id);
    return {
      user: toAuthUser(user),
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
    };
  }

  /** POST /auth/logout — revoke the session server-side. */
  logout(token: string | undefined): void {
    if (token) {
      this.sessions.revoke(token);
    }
  }

  /** POST /auth/refresh — rotate the session id and extend expiry. */
  async refresh(token: string | undefined): Promise<AuthResult> {
    if (!token) {
      throw sessionExpired();
    }
    const record = this.sessions.resolve(token);
    if (!record) {
      throw sessionExpired();
    }
    const rotated = this.sessions.rotate(token, record.userId);
    if (!rotated) {
      throw sessionExpired();
    }
    const user = await this.users.findById(record.userId);
    if (!user || user.status !== 'ACTIVE') {
      this.sessions.revoke(rotated.token);
      throw sessionExpired();
    }
    return {
      user: toAuthUser(user),
      sessionToken: rotated.token,
      sessionExpiresAt: rotated.expiresAt,
    };
  }

  /** Resolve a request session token into the authenticated user (for guards). */
  async resolveSessionUser(token: string | undefined): Promise<UserProfile | null> {
    if (!token) {
      return null;
    }
    const record = this.sessions.resolve(token);
    if (!record) {
      return null;
    }
    const user = await this.users.findById(record.userId);
    if (!user || user.status !== 'ACTIVE') {
      return null;
    }
    return toUserProfile(user);
  }
}

function invalidCredentials(): ApiHttpException {
  return new ApiHttpException(
    HttpStatus.UNAUTHORIZED,
    'INVALID_CREDENTIALS',
    'Invalid email or password',
  );
}

function sessionExpired(): ApiHttpException {
  return new ApiHttpException(
    HttpStatus.UNAUTHORIZED,
    'SESSION_EXPIRED',
    'Session is missing, invalid or expired',
  );
}
