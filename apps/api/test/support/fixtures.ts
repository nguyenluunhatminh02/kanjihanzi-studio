/**
 * Shared fixtures for API integration tests.
 *
 * Provides authenticated agents (session cookie handled by supertest), seed
 * lookups (the database is prepared by packages/db prisma/seed.ts) and small
 * builders for request payloads that must satisfy server-side validation.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { getDb } from './db';

/** Supertest agent that persists the session cookie across requests. */
export type TestAgent = ReturnType<typeof request.agent>;

/** Credentials + identity of a user created through the API. */
export interface TestUser {
  id: string;
  email: string;
  password: string;
  displayName: string;
}

/** Base path for every versioned route (matches main.ts global prefix). */
export const API = '/api/v1';

/** Create a cookie-persistent supertest agent bound to the app server. */
export function agentFor(app: INestApplication): TestAgent {
  return request.agent(app.getHttpServer());
}

/** Generate a unique email so suites can register without colliding. */
export function uniqueEmail(prefix = 'learner'): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
}

/**
 * Register a new user through POST /auth/register and return their identity.
 * Throws with the response body when registration fails so failures are
 * diagnosable from the test log alone.
 */
export async function registerUser(
  agent: TestAgent,
  overrides: Partial<{ email: string; password: string; displayName: string }> = {},
): Promise<TestUser> {
  const email = overrides.email ?? uniqueEmail();
  const password = overrides.password ?? 'Str0ngTestPass1';
  const displayName = overrides.displayName ?? 'Integration Learner';

  const res = await agent.post(`${API}/auth/register`).send({ email, password, displayName });

  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    id: res.body.data.user.id as string,
    email,
    password,
    displayName,
  };
}

/**
 * Log in an existing account and return the identity from the login response.
 * The agent keeps the session cookie for subsequent requests.
 */
export async function loginUser(
  agent: TestAgent,
  email: string,
  password: string,
): Promise<TestUser> {
  const res = await agent.post(`${API}/auth/login`).send({ email, password });
  if (res.status !== 200) {
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    id: res.body.data.user.id as string,
    email,
    password,
    displayName: res.body.data.user.displayName as string,
  };
}

/** Seeded admin credentials created by packages/db/prisma/seed.ts. */
export const SEEDED_ADMIN = {
  email: 'admin@kanjihanzi.local',
  password: 'ChangeMe123!',
} as const;

/** Look up a seeded track (optionally by language code). */
export async function findSeededTrack(languageCode?: 'ja' | 'zh') {
  const track = await getDb().learningTrack.findFirst({
    where: languageCode ? { language: { code: languageCode } } : {},
    orderBy: { code: 'asc' },
    include: { language: { select: { code: true } } },
  });
  if (!track) throw new Error('seed data missing: no learning track found');
  return track;
}

/** Look up a seeded published lesson with its level attached. */
export async function findSeededLesson() {
  const lesson = await getDb().lesson.findFirst({
    where: { status: 'PUBLISHED' },
    orderBy: [{ levelId: 'asc' }, { sortOrder: 'asc' }],
    include: { level: { select: { id: true, trackId: true, code: true } } },
  });
  if (!lesson) throw new Error('seed data missing: no published lesson found');
  return lesson;
}

/** Look up a seeded level (child of a track). */
export async function findSeededLevel() {
  const level = await getDb().learningLevel.findFirst({
    orderBy: [{ trackId: 'asc' }, { sortOrder: 'asc' }],
  });
  if (!level) throw new Error('seed data missing: no learning level found');
  return level;
}

/**
 * Look up a seeded character that has at least one stroke set, so practice
 * attempts can reference a known dataset version (PRD section 20.6).
 */
export async function findSeededCharacter(languageCode: 'ja' | 'zh' = 'ja') {
  const character = await getDb().character.findFirst({
    where: {
      languageCode,
      strokeSets: { some: {} },
    },
    orderBy: { glyph: 'asc' },
    include: {
      strokeSets: {
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { datasetVersion: true, strokeCount: true },
      },
    },
  });
  if (!character) {
    throw new Error(`seed data missing: no ${languageCode} character with stroke sets`);
  }
  return {
    ...character,
    datasetVersion: character.strokeSets[0].datasetVersion,
  };
}

/**
 * Build a fully consistent PASSED attempt payload (PRD section 20.6):
 * every stroke passed, score above the pass threshold, zero mistakes.
 * `userStrokes` is optional and only needed under SERVER_EVAL_VERIFY (F-01).
 */
export function buildPassedAttempt(input: {
  characterId: string;
  datasetVersion: string;
  totalStrokes: number;
  idempotencyKey?: string;
  mode?: 'TRACE' | 'FREEHAND' | 'REVIEW';
}) {
  const total = input.totalStrokes;
  return {
    idempotencyKey: input.idempotencyKey ?? randomUUID(),
    characterId: input.characterId,
    mode: input.mode ?? 'FREEHAND',
    datasetVersion: input.datasetVersion,
    algorithmVersion: 'stroke-eval-1.0.0',
    totalStrokes: total,
    passedStrokes: total,
    mistakeCount: 0,
    overallScore: 95,
    durationMs: 5_000,
    result: 'PASSED',
    strokeResults: Array.from({ length: total }, (_, index) => ({
      strokeIndex: index,
      score: 100,
      passed: true,
      errors: [] as string[],
    })),
    userStrokes: undefined as
      | Array<{
          id?: string;
          points: Array<{ x: number; y: number; timestamp: number; pressure?: number }>;
          startedAt?: number;
          endedAt?: number;
        }>
      | undefined,
  };
}
