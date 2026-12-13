/**
 * Integration: public curriculum reads (PRD sections 20.3-20.5).
 * tracks / levels / lessons / characters (stroke data + vocabulary) plus a
 * health-check smoke test. All data comes from the prisma seed.
 */
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import {
  API,
  agentFor,
  findSeededCharacter,
  findSeededLesson,
  findSeededLevel,
  findSeededTrack,
} from './support/fixtures';

describe('curriculum reads (tracks / lessons / characters)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  describe('health', () => {
    it('answers on the un-prefixed health route', async () => {
      const res = await agent.get('/health');
      expect(res.status).toBe(200);
    });
  });

  describe('GET /tracks', () => {
    it('lists seeded tracks with embedded levels', async () => {
      const res = await agent.get(`${API}/tracks`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);

      const codes = res.body.data.map((t: { code: string }) => t.code);
      expect(codes).toEqual(expect.arrayContaining(['ja-jlpt', 'zh-general']));

      for (const track of res.body.data) {
        expect(track).toMatchObject({
          id: expect.any(String),
          code: expect.any(String),
          name: expect.any(String),
          language: expect.stringMatching(/^(ja|zh)$/),
        });
        expect(Array.isArray(track.levels)).toBe(true);
      }
    });

    it('filters tracks by language', async () => {
      const res = await agent.get(`${API}/tracks?language=ja`);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      for (const track of res.body.data) {
        expect(track.language).toBe('ja');
      }
    });

    it('returns track detail with curriculum version and ordered levels', async () => {
      const seeded = await findSeededTrack('ja');
      const res = await agent.get(`${API}/tracks/${seeded.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: seeded.id,
        code: seeded.code,
        language: 'ja',
        curriculumVersion: seeded.curriculumVersion,
      });
      expect(res.body.data.levels.length).toBeGreaterThan(0);
    });

    it('404s for an unknown track and 400s for a malformed id', async () => {
      const missing = await agent.get(
        `${API}/tracks/00000000-0000-4000-8000-000000000000`,
      );
      expect(missing.status).toBe(404);

      const malformed = await agent.get(`${API}/tracks/not-a-uuid`);
      expect(malformed.status).toBe(400);
    });

    it('lists a track levels ordered by sort_order', async () => {
      const seeded = await findSeededTrack('ja');
      const res = await agent.get(`${API}/tracks/${seeded.id}/levels`);

      expect(res.status).toBe(200);
      const codes = res.body.data.map((l: { code: string }) => l.code);
      expect(codes[0]).toBe('N5');
      // JLPT track is N5..N1 in ascending difficulty (seed defines5 levels).
      expect(res.body.data).toHaveLength(5);
      expect(codes).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    });
  });

  describe('GET /levels/:id/lessons and /lessons/:id', () => {
    it('lists published lessons for a level with page metadata', async () => {
      const level = await findSeededLevel();
      const res = await agent.get(`${API}/levels/${level.id}/lessons`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.page).toMatchObject({ limit: expect.any(Number) });

      const published = await getDb().lesson.count({
        where: { levelId: level.id, status: 'PUBLISHED' },
      });
      expect(res.body.data.length).toBeLessThanOrEqual(published);
    });

    it('returns lesson detail with ordered characters', async () => {
      const lesson = await findSeededLesson();
      const res = await agent.get(`${API}/lessons/${lesson.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: lesson.id,
        title: lesson.title,
        status: 'PUBLISHED',
      });
      expect(Array.isArray(res.body.data.characters)).toBe(true);
      expect(res.body.data.characters.length).toBeGreaterThan(0);
    });

    it('404s for an unpublished or unknown lesson', async () => {
      const draft = await getDb().lesson.findFirst({
        where: { status: 'DRAFT' },
      });
      const target =
        draft?.id ?? '00000000-0000-4000-8000-000000000000';
      const res = await agent.get(`${API}/lessons/${target}`);
      expect(res.status).toBe(404);
    });
  });

  describe('GET /characters/:id/stroke-data and /vocabulary', () => {
    it('serves published stroke data for a seeded character', async () => {
      const character = await findSeededCharacter('ja');
      const res = await agent.get(
        `${API}/characters/${character.id}/stroke-data`,
      );

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        characterId: character.id,
        strokeCount: character.strokeCount,
        datasetVersion: expect.any(String),
        assetUrl: expect.stringMatching(/^(https?:|\/api\/v1\/strokes\/)/),
        checksum: expect.stringContaining('sha256:'),
        qualityStatus: 'VERIFIED',
      });
      expect(res.body.data.coordinateSystem).toMatchObject({
        width: expect.any(Number),
        height: expect.any(Number),
      });
    });

    it('404s when no published stroke data exists', async () => {
      const res = await agent.get(
        `${API}/characters/00000000-0000-4000-8000-000000000000/stroke-data`,
      );
      expect(res.status).toBe(404);
    });

    it('serves vocabulary examples for a seeded character', async () => {
      const character = await findSeededCharacter('ja');
      const res = await agent.get(
        `${API}/characters/${character.id}/vocabulary`,
      );

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      if (res.body.data.length > 0) {
        expect(res.body.data[0]).toMatchObject({
          id: expect.any(String),
          term: expect.any(String),
          meaning: expect.any(String),
        });
      }
    });
  });
});
