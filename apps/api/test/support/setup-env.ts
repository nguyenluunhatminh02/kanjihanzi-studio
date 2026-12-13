/**
 * Jest setupFiles hook — environment defaults that must exist before any
 * application module is imported.
 *
 * ConfigModule.forRoot() reads process.env when AppModule is evaluated, and
 * SessionService refuses to start without a 32+ character SESSION_SECRET,
 * so these values are applied at setup time rather than inside each spec.
 *
 * DATABASE_URL resolution order (see test/support/db.ts):
 *   1. TEST_DATABASE_URL (explicit test database, always wins)
 *   2. DATABASE_URL      (whatever the developer/CI already exported)
 *   3. local compose-override default (127.0.0.1:5438, see docker-compose.test.yml)
 */

import 'reflect-metadata';
const COMPOSE_OVERRIDE_DEFAULT =
  'postgresql://app:local_dev_password@127.0.0.1:5438/kanjihanzi';

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL ||
  COMPOSE_OVERRIDE_DEFAULT;
process.env.SESSION_SECRET =
  process.env.SESSION_SECRET ||
  'kanjihanzi-integration-test-secret-0123456789';
process.env.COOKIE_NAME = process.env.COOKIE_NAME || 'kh_session';
process.env.COOKIE_SECURE = process.env.COOKIE_SECURE || 'false';
process.env.COOKIE_SAMESITE = process.env.COOKIE_SAMESITE || 'lax';
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'error';

export {};
