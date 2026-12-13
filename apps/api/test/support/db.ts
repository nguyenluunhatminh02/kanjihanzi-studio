/**
 * Database helpers for API integration tests.
 *
 * The suite talks to a real PostgreSQL instance (PRD section 27.3). The URL
 * comes from TEST_DATABASE_URL / DATABASE_URL / the compose-override default
 * (see setup-env.ts and test/README.md). Before booting the app each spec
 * asserts the host is reachable so a missing database fails fast with
 * actionable instructions instead of a Prisma connection stack trace.
 */
import { createConnection } from 'node:net';
import { PrismaClient } from '@kanjihanzi/db';

let client: PrismaClient | null = null;

/** Lazily create one PrismaClient per test process (after env is final). */
export function getDb(): PrismaClient {
  if (!client) {
    client = new PrismaClient();
  }
  return client;
}

/** Disconnect the shared test PrismaClient. */
export async function closeDb(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
}

/** The DATABASE_URL the suite will use. */
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set (setup-env.ts should set it)');
  }
  return url;
}

/**
 * Fail fast with setup instructions when PostgreSQL is not reachable.
 * Call this in beforeAll before createTestApp().
 */
export async function assertDatabaseReachable(): Promise<void> {
  const url = databaseUrl();
  let host: string;
  let port: number;
  try {
    const parsed = new URL(url);
    host = parsed.hostname || '127.0.0.1';
    port = parsed.port ? Number(parsed.port) : 5432;
  } catch {
    throw new Error(`DATABASE_URL is not a valid URL: ${url}`);
  }

  try {
    await probe(host, port, 3_000);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `PostgreSQL is not reachable at ${host}:${port} (${reason}).\n` +
        'Start the test database and apply the schema/seed:\n' +
        '  npm run test:db  -or-  bash test/scripts/setup-db.sh\n' +
        'or point the suite at an existing database:\n' +
        '  TEST_DATABASE_URL=postgresql://user:pass@host:5432/db npm test',
      { cause: error },
    );
  }
}

/** Raw TCP probe — catches "port not listening" before Prisma boots. */
function probe(host: string, port: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.end();
      resolve();
    });
    socket.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}
