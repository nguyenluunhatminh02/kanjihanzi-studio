import { Injectable } from '@nestjs/common';
import { hash, hashSync, verify } from '@node-rs/argon2';
import type { ApiErrorDetail } from '@kanjihanzi/shared';
import { ApiHttpException } from './api-http.exception';

/** OWASP-recommended Argon2id parameters (memory in KiB). */
const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  // Algorithm defaults to Argon2id in @node-rs/argon2.
} as const;

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Argon2id password hashing and policy enforcement (PRD sections 18.1, 20.2, 22.1).
 * Kept free of Nest request/response types so it is trivially unit-testable.
 */
@Injectable()
export class PasswordService {
  /** Verified against when an email is unknown, to equalize response timing. */
  private dummyHash: string | null = null;

  async hashPassword(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  async verifyPassword(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  /**
   * Burn roughly the same CPU as a real verification when the account does
   * not exist, so attackers cannot enumerate emails via response timing.
   */
  async verifyDummy(password: string): Promise<void> {
    this.dummyHash ??= hashSync('timing-equalization-placeholder', ARGON2_OPTIONS);
    try {
      await verify(this.dummyHash, password);
    } catch {
      // Ignore: purpose is only to spend comparable time.
    }
  }

  /**
   * Composition rules live here (the shared Zod schema only caps length,
   * see packages/shared/src/schemas/auth.schema.ts).
   */
  assertPasswordPolicy(password: string): void {
    const details: ApiErrorDetail[] = [];
    if (password.length < MIN_PASSWORD_LENGTH) {
      details.push({
        field: 'password',
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      });
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      details.push({
        field: 'password',
        message: `Password must be at most ${MAX_PASSWORD_LENGTH} characters`,
      });
    }
    if (!/[A-Za-z]/.test(password)) {
      details.push({
        field: 'password',
        message: 'Password must contain at least one letter',
      });
    }
    if (!/[0-9]/.test(password)) {
      details.push({
        field: 'password',
        message: 'Password must contain at least one digit',
      });
    }
    if (details.length > 0) {
      throw new ApiHttpException(400, 'VALIDATION_ERROR', 'Invalid password', details);
    }
  }
}
