/**
 * Jest configuration for KanjiHanzi Studio API integration tests.
 *
 * Tests boot the real NestJS AppModule against a real PostgreSQL database
 * (see test/README.md for database setup). TypeScript is compiled by ts-jest
 * with a dedicated test/tsconfig.json so the app's strict NestJS settings
 * (decorator metadata) apply without pulling in build-only options.
 *
 * @nestjs/* v12 ships pure ESM ("type": "module"). On Node >= 24.9 Jest
 * supports require(esm) natively when started with --experimental-vm-modules
 * (set in the npm test script). Those packages are therefore left
 * untransformed; only workspace TypeScript is compiled by ts-jest.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.spec.ts'],
  // Must run before any application module is imported (ConfigModule reads
  // process.env at import time; SESSION_SECRET is required by SessionService).
  // reflect-metadata must also load before any decorated class so Nest can
  // read design:paramtypes when @nestjs/* itself is loaded as native ESM.
  setupFiles: [
    'reflect-metadata',
    '<rootDir>/test/support/setup-env.ts',
  ],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/test/tsconfig.json',
        // Integration tests assert HTTP behaviour, not type-level contracts;
        // diagnostics stay off so another module's in-flight type errors do
        // not mask runtime results.
        diagnostics: false,
      },
    ],
  },
  // Leave node_modules untransformed so Jest's native require(esm) loads
  // @nestjs/*; still compile workspace packages that ship as plain JS.
  transformIgnorePatterns: ['/node_modules/(?!(@kanjihanzi)/)'],
  testTimeout: 30_000,
  // One worker keeps in-memory rate-limit buckets and Postgres connections
  // predictable across suites (the npm script also passes --runInBand).
  maxWorkers: 1,
};
