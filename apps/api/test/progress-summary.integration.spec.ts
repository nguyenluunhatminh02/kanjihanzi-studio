/**
 * Integration: progress summary (PRD sections 20.7, 19.2).
 *
 * GET /progress/summary aggregates per-language dashboard counters for the
 * signed-in learner (see packages/shared/src/api/progress.ts).
 */
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import {
  API,
  agentFor,
  buildPassedAttempt,
  findSeededCharacter,
  registerUser,
} from './support/fixtures';

describe('progress summary', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;
  let userId: string;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
    const user = await registerUser(agent);
    userId = user.id;
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  it('requires authentication', async () => {
    const res = await agentFor(app).get(`${API}/progress/summary`);
    expect(res.status).toBe(401);
  });

  it('returns zeroed counters for a brand-new learner', async () => {
    const res = await agent.get(`${API}/progress/summary`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      japanese: {
        completedLessons: expect.any(Number),
        totalLessons: expect.any(Number),
        charactersLearning: expect.any(Number),
        charactersMastered: expect.any(Number),
      },
      chinese: {
        completedLessons: expect.any(Number),
        totalLessons: expect.any(Number),
        charactersLearning: expect.any(Number),
        charactersMastered: expect.any(Number),
      },
      reviewDue: expect.any(Number),
    });

    const fresh = await getDb().userCharacterProgress.count({
      where: { userId },
    });
    expect(fresh).toBe(0);
    expect(res.body.data.japanese.charactersLearning).toBe(0);
    expect(res.body.data.japanese.charactersMastered).toBe(0);
    expect(res.body.data.japanese.completedLessons).toBe(0);
    expect(res.body.data.chinese.charactersLearning).toBe(0);
    expect(res.body.data.chinese.completedLessons).toBe(0);
    expect(res.body.data.reviewDue).toBe(0);
  });

  it('counts total lessons per language from published content', async () => {
    const res = await agent.get(`${API}/progress/summary`);

    const publishedJa = await countLessonsForLanguage('ja');
    const publishedZh = await countLessonsForLanguage('zh');

    expect(res.status).toBe(200);
    expect(res.body.data.japanese.totalLessons).toBe(publishedJa);
    expect(res.body.data.chinese.totalLessons).toBe(publishedZh);
  });

  it('reflects practice activity in the counters', async () => {
    const character = await findSeededCharacter('ja');
    const payload = buildPassedAttempt({
      characterId: character.id,
      datasetVersion: character.datasetVersion,
      totalStrokes: character.strokeCount,
    });

    const attempt = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);
    expect(attempt.status).toBe(201);

    const res = await agent.get(`${API}/progress/summary`);
    expect(res.status).toBe(200);
    expect(
      res.body.data.japanese.charactersLearning +
        res.body.data.japanese.charactersMastered,
    ).toBeGreaterThanOrEqual(1);
    expect(res.body.data.japanese.charactersMastered).toBeGreaterThanOrEqual(0);
  });
});

/** Published lesson count for a language (level -> track -> language join). */
async function countLessonsForLanguage(code: 'ja' | 'zh'): Promise<number> {
  return getDb().lesson.count({
    where: {
      status: 'PUBLISHED',
      level: { track: { language: { code } } },
    },
  });
}
