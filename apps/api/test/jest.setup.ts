/**
 * Global test setup: required env vars for boot-time config providers.
 * SessionService rejects secrets shorter than 32 characters.
 */
process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
process.env.SESSION_SECRET =
  process.env.SESSION_SECRET ??
  'test-session-secret-at-least-32-characters-long';
process.env.COOKIE_NAME = process.env.COOKIE_NAME ?? 'kh_session';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://app:local_dev_password@localhost:5432/kanjihanzi';
process.env.CORS_ORIGINS = process.env.CORS_ORIGINS ?? 'http://localhost:3000';
