/**
 * Unit tests for guest sentence practice session storage.
 * Tests expiration logic and pure functions.
 */

import { describe, it, expect } from 'vitest';
import { isSessionExpired } from './guest-session-storage';

describe('isSessionExpired', () => {
  it('returns false for fresh session (just created)', () => {
    const now = Date.now();
    const updatedAt = new Date(now).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(false);
  });

  it('returns false for session updated 6 days ago', () => {
    const now = Date.now();
    const sixDaysAgo = now - 6 * 24 * 60 * 60 * 1000;
    const updatedAt = new Date(sixDaysAgo).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(false);
  });

  it('returns true for session updated exactly 7 days ago', () => {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const updatedAt = new Date(sevenDaysAgo).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(true);
  });

  it('returns true for session updated 8 days ago', () => {
    const now = Date.now();
    const eightDaysAgo = now - 8 * 24 * 60 * 60 * 1000;
    const updatedAt = new Date(eightDaysAgo).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(true);
  });

  it('returns true for session updated 30 days ago', () => {
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const updatedAt = new Date(thirtyDaysAgo).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(true);
  });

  it('returns true for invalid timestamp', () => {
    const now = Date.now();
    expect(isSessionExpired('invalid-date', now)).toBe(true);
  });

  it('returns true for empty string timestamp', () => {
    const now = Date.now();
    expect(isSessionExpired('', now)).toBe(true);
  });

  it('handles boundary case: just under 7 days', () => {
    const now = Date.now();
    const justUnder7Days = now - (7 * 24 * 60 * 60 * 1000 - 1);
    const updatedAt = new Date(justUnder7Days).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(false);
  });

  it('handles boundary case: just over 7 days', () => {
    const now = Date.now();
    const justOver7Days = now - (7 * 24 * 60 * 60 * 1000 + 1);
    const updatedAt = new Date(justOver7Days).toISOString();
    expect(isSessionExpired(updatedAt, now)).toBe(true);
  });
});
