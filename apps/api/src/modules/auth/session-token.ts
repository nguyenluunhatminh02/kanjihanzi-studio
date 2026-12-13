import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Stateless signing helpers for the session cookie (PRD section 22.1).
 * Token format: `<sessionId>.<base64url HMAC-SHA256(sessionId)>`.
 * Pure functions — no Nest or Express dependencies — so they unit-test easily.
 */

function mac(sessionId: string, secret: string): string {
  return createHmac('sha256', secret).update(sessionId).digest('base64url');
}

/** Produce a tamper-evident cookie value for a session id. */
export function signSessionId(sessionId: string, secret: string): string {
  return `${sessionId}.${mac(sessionId, secret)}`;
}

/**
 * Verify the cookie value and return the embedded session id.
 * Returns null when the signature does not match or the format is wrong.
 */
export function verifySessionToken(token: string, secret: string): string | null {
  const separator = token.lastIndexOf('.');
  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }
  const sessionId = token.slice(0, separator);
  const provided = token.slice(separator + 1);
  const expected = mac(sessionId, secret);
  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }
  return sessionId;
}
