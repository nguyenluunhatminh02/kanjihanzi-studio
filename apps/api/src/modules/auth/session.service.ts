import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type { CookieOptions, Request, Response } from 'express';
import { signSessionId, verifySessionToken } from './session-token';

/** Server-side session record (PRD section 22.1: session expiration and renewal). */
export interface SessionRecord {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

/** Session and cookie settings resolved from environment (PRD Appendix B). */
export interface SessionConfig {
  secret: string;
  cookieName: string;
  ttlMs: number;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  domain?: string;
}

export const SESSION_CONFIG = 'SESSION_CONFIG';

const MAX_STORED_SESSIONS = 10_000;

/**
 * Server-managed sessions with a signed HttpOnly cookie (PRD sections 18.3, 22.1).
 *
 * The cookie carries only a signed random session id; identity and expiry live
 * server-side so logout and refresh revoke state for real. The store is
 * in-memory for the MVP — TODO: swap SessionStore for Redis/Postgres when
 * multi-instance deployment is required.
 */
@Injectable()
export class SessionService {
  private readonly sessions = new Map<string, SessionRecord>();

  constructor(@Inject(SESSION_CONFIG) private readonly config: SessionConfig) {
    if (!config.secret || config.secret.length < 32) {
      throw new Error('SESSION_SECRET must be set to at least 32 characters');
    }
  }

  get cookieName(): string {
    return this.config.cookieName;
  }

  /** Issue a new session for the user and return the signed cookie token. */
  create(userId: string): { token: string; expiresAt: Date } {
    this.sweepExpired();
    const id = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + this.config.ttlMs);
    this.sessions.set(id, {
      id,
      userId,
      createdAt: new Date(),
      expiresAt,
    });
    return { token: signSessionId(id, this.config.secret), expiresAt };
  }

  /** Resolve a signed cookie token to a live session, or null if invalid/expired. */
  resolve(token: string): SessionRecord | null {
    const sessionId = verifySessionToken(token, this.config.secret);
    if (!sessionId) {
      return null;
    }
    const record = this.sessions.get(sessionId);
    if (!record) {
      return null;
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      this.sessions.delete(sessionId);
      return null;
    }
    return record;
  }

  /** Revoke a session (logout). Returns true when a session was removed. */
  revoke(token: string): boolean {
    const sessionId = verifySessionToken(token, this.config.secret);
    if (!sessionId) {
      return false;
    }
    return this.sessions.delete(sessionId);
  }

  /**
   * Refresh: verify the current session, then rotate to a fresh session id
   * (fixation protection) with a renewed expiry (PRD section 22.1).
   */
  rotate(token: string, userId: string): { token: string; expiresAt: Date } | null {
    const record = this.resolve(token);
    if (!record || record.userId !== userId) {
      return null;
    }
    this.sessions.delete(record.id);
    return this.create(userId);
  }

  /** Read the raw session token from the request cookies. */
  readToken(req: Pick<Request, 'cookies'>): string | undefined {
    return req.cookies?.[this.config.cookieName];
  }

  /** Set the session cookie: HttpOnly, SameSite, Secure in production (PRD 22.1). */
  setCookie(res: Response, token: string, expiresAt: Date): void {
    res.cookie(this.config.cookieName, token, {
      ...this.cookieOptions(),
      expires: expiresAt,
    });
  }

  /** Clear the session cookie (logout / failed refresh). */
  clearCookie(res: Response): void {
    res.clearCookie(this.config.cookieName, this.cookieOptions());
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.secure,
      sameSite: this.config.sameSite,
      domain: this.config.domain,
      path: '/',
    };
  }

  /** Lazy cleanup so the in-memory map cannot grow without bound. */
  private sweepExpired(): void {
    if (this.sessions.size < MAX_STORED_SESSIONS) {
      return;
    }
    const now = Date.now();
    for (const [id, record] of this.sessions) {
      if (record.expiresAt.getTime() <= now) {
        this.sessions.delete(id);
      }
    }
  }
}

/** Build SessionConfig from process env (used by AuthModule). */
export function sessionConfigFromEnv(): SessionConfig {
  const rawSecure = process.env.COOKIE_SECURE;
  const secure =
    rawSecure !== undefined && rawSecure !== ''
      ? rawSecure === 'true'
      : process.env.NODE_ENV === 'production';
  const sameSiteRaw = process.env.COOKIE_SAMESITE ?? 'lax';
  const sameSite =
    sameSiteRaw === 'strict' || sameSiteRaw === 'none' ? sameSiteRaw : 'lax';
  const ttlHours = Number(process.env.SESSION_TTL_HOURS);
  return {
    secret: process.env.SESSION_SECRET ?? '',
    cookieName: process.env.COOKIE_NAME || 'kh_session',
    ttlMs: (Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 168) * 3_600_000,
    secure,
    sameSite,
    domain: process.env.COOKIE_DOMAIN || undefined,
  };
}
