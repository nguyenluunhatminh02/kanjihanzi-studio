/**
 * Integration: guest progress sync with merge + dedup (PRD sections 23.1-23.3).
 *
 * Contract: packages/shared/src/api/progress.ts (SyncProgressRequest /
 * SyncProgressResponse). Each record carries a client-generated recordId;
 * resubmitting an already-synchronised recordId must be skipped, never
 * double-counted (PRD 23.3).
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb } from './support/db';
import { API, agentFor, findSeededCharacter, registerUser } from './support/fixtures';

describe('guest progress sync (merge + dedup)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;
  let characterId: string;
  let lessonId: string | undefined;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
    await registerUser(agent);

    const character = await findSeededCharacter('ja');
    characterId = character.id;

    const lesson = await import('./support/db').then(({ getDb }) =>
      getDb().lesson.findFirst({
        where: { status: 'PUBLISHED' },
        select: { id: true },
      }),
    );
    lessonId = lesson?.id;
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  function buildRecord(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      recordId: randomUUID(),
      schemaVersion: 1,
      characterId,
      practiceCount: 2,
      successfulCount: 1,
      bestScore: 88,
      lastPracticedAt: new Date().toISOString(),
      lessonCompleted: false,
      ...overrides,
    };
  }

  it('requires authentication', async () => {
    const res = await agentFor(app)
      .post(`${API}/progress/sync`)
      .send({
        batchId: randomUUID(),
        records: [buildRecord()],
      });
    expect(res.status).toBe(401);
  });

  it('imports a guest batch and reports the merged character state', async () => {
    const record = buildRecord();
    const res = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [record],
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      importedRecords: 1,
      skippedRecords: 0,
    });
    expect(Array.isArray(res.body.data.characters)).toBe(true);
    expect(Array.isArray(res.body.data.lessons)).toBe(true);

    const synced = res.body.data.characters.find(
      (c: { characterId: string }) => c.characterId === characterId,
    );
    expect(synced).toBeDefined();
    expect(synced.practiceCount).toBeGreaterThanOrEqual(2);
    expect(synced.successfulCount).toBeGreaterThanOrEqual(1);
  });

  it('deduplicates repeated recordIds across batches (PRD 23.3)', async () => {
    const record = buildRecord({ practiceCount: 5, successfulCount: 3 });

    const first = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [record],
    });
    expect(first.status).toBe(200);
    expect(first.body.data.importedRecords).toBe(1);

    // Same recordId again (new batch, as a real client retry would send).
    const second = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [record],
    });
    expect(second.status).toBe(200);
    expect(second.body.data.importedRecords).toBe(0);
    expect(second.body.data.skippedRecords).toBe(1);
  });

  it('merges a mixed batch of new and already-synced records', async () => {
    const seen = buildRecord({ practiceCount: 1 });
    await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [seen],
    });

    const fresh = buildRecord({ practiceCount: 4, successfulCount: 2 });
    const res = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [seen, fresh],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.importedRecords).toBe(1);
    expect(res.body.data.skippedRecords).toBe(1);
  });

  it('merges lesson completion from a guest record', async () => {
    const res = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [
        buildRecord({
          lessonCompleted: true,
          ...(lessonId ? { lessonId } : {}),
        }),
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.importedRecords).toBe(1);
    const completed = res.body.data.lessons.find(
      (l: { lessonId?: string }) => l.lessonId === lessonId,
    );
    if (lessonId) {
      expect(completed).toBeDefined();
      expect(completed.completed).toBe(true);
    }
  });

  it('rejects an empty batch with SYNC_BATCH_EMPTY', async () => {
    const res = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [],
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'SYNC_BATCH_EMPTY' });
  });

  it('rejects records referencing unknown characters', async () => {
    const res = await agent.post(`${API}/progress/sync`).send({
      batchId: randomUUID(),
      records: [buildRecord({ characterId: randomUUID() })],
    });

    expect(res.status).toBe(400);
    expect(res.body.statusCode).toBe(400);
  });
});
