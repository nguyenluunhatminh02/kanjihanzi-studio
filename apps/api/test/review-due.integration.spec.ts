/**
 * Integration: review due queue (PRD sections 20.8, 24.3-24.4).
 *
 * Review schedules are seeded directly through Prisma because the attempt ->
 * schedule creation path (FR-041) lives in another module; the API surface
 * under test here is GET /review/due, GET /review/stats and
 * POST /review/complete.
 */
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import { API, agentFor, findSeededCharacter, registerUser } from './support/fixtures';

describe('review (due queue and scheduling)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;
  let userId: string;
  let characterId: string;
  let glyph: string;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
    const user = await registerUser(agent);
    userId = user.id;

    const character = await findSeededCharacter('ja');
    characterId = character.id;
    glyph = character.glyph;

    // An overdue schedule makes the character appear in the due queue.
    await getDb().reviewSchedule.upsert({
      where: { userId_characterId: { userId, characterId } },
      create: {
        userId,
        characterId,
        nextReviewAt: new Date(Date.now() - 60 * 60 * 1000),
        intervalDays: 1,
        easeFactor: 2.5,
        repetitionCount: 0,
        lapseCount: 0,
      },
      update: {
        nextReviewAt: new Date(Date.now() - 60 * 60 * 1000),
        intervalDays: 1,
        easeFactor: 2.5,
        repetitionCount: 0,
        lapseCount: 0,
      },
    });
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  it('requires authentication', async () => {
    const res = await agentFor(app).get(`${API}/review/due`);
    expect(res.status).toBe(401);
  });

  it('returns overdue review items for the caller only', async () => {
    const res = await agent.get(`${API}/review/due`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);

    const item = res.body.data.find(
      (entry: { characterId: string }) => entry.characterId === characterId,
    );
    expect(item).toBeDefined();
    expect(item).toMatchObject({
      characterId,
      glyph,
      language: 'ja',
      strokeCount: expect.any(Number),
      dueAt: expect.any(String),
      intervalDays: 1,
      suggestedAction: expect.stringMatching(/^(REVIEW|PRACTICE|FOCUS_MISTAKES)$/),
    });
    expect(res.body.page).toMatchObject({ limit: expect.any(Number) });
  });

  it('does not leak another user schedules', async () => {
    const other = await agentFor(app);
    await registerUser(other);

    const res = await other.get(`${API}/review/due`);
    expect(res.status).toBe(200);
    const leaked = res.body.data.find(
      (entry: { characterId: string }) => entry.characterId === characterId,
    );
    expect(leaked).toBeUndefined();
  });

  it('reports review statistics for the caller', async () => {
    const res = await agent.get(`${API}/review/stats`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      dueCount: expect.any(Number),
      scheduledCount: expect.any(Number),
      reviewedLast7Days: expect.any(Number),
    });
    expect(res.body.data.dueCount).toBeGreaterThanOrEqual(1);
  });

  it('GET /review/due-count returns { due } for authenticated users', async () => {
    const res = await agent.get(`${API}/review/due-count`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      data: {
        due: expect.any(Number),
      },
    });
    // The seeded overdue schedule from beforeAll must be counted.
    expect(res.body.data.due).toBeGreaterThanOrEqual(1);
  });

  it('GET /review/due-count requires authentication', async () => {
    const res = await agentFor(app).get(`${API}/review/due-count`);
    expect(res.status).toBe(401);
  });

  it('completes a review and pushes the next due date into the future', async () => {
    const res = await agent.post(`${API}/review/complete`).send({
      characterId,
      outcome: 'GOOD',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      characterId,
      outcome: 'GOOD',
      nextReviewAt: expect.any(String),
      intervalDays: expect.any(Number),
    });

    const nextReviewAt = new Date(res.body.data.nextReviewAt);
    expect(nextReviewAt.getTime()).toBeGreaterThan(Date.now());

    const schedule = await getDb().reviewSchedule.findUnique({
      where: { userId_characterId: { userId, characterId } },
    });
    expect(schedule).not.toBeNull();
    expect(schedule!.intervalDays).toBeGreaterThanOrEqual(1);
    expect(schedule!.repetitionCount).toBeGreaterThanOrEqual(1);
  });

  it('rejects an unknown review outcome with 400 INVALID_REVIEW_OUTCOME', async () => {
    const res = await agent.post(`${API}/review/complete`).send({
      characterId,
      outcome: 'MAYBE',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'INVALID_REVIEW_OUTCOME' });
  });

  it('404s when the caller has no schedule for the character', async () => {
    const stranger = await agentFor(app);
    await registerUser(stranger);

    const res = await stranger.post(`${API}/review/complete`).send({
      characterId,
      outcome: 'GOOD',
    });

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ code: 'REVIEW_ITEM_NOT_FOUND' });
  });
});
