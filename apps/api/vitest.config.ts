/**
 * Vitest config for apps/api smoke/integration tests.
 * Vitest loads pure-ESM @nestjs/* v12 packages natively (Jest cannot).
 * Env defaults come from test/support/setup-env.ts (shared with Jest).
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./test/support/setup-env.ts'],
    include: ['test/**/*.spec.ts'],
    testTimeout: 30_000,
    // Single worker: rate-limit buckets and DB connections stay predictable.
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: true },
    },
  },
});
