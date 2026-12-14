/**
 * Integration: practice attempts with idempotency + evaluation integrity
 * (PRD sections 20.6, 24.2; PR-1 F-01/F-02/F-16/F-17/F-21).
 *
 * Core guarantees:
 * - Same Idempotency-Key twice persists one row and replays the first response;
 *   a different payload under the same key is a 409 conflict.
 * - SERVER_EVAL_VERIFY=true fails closed BEFORE any DB write
 *   (EVALUATION_REQUIRED / EVALUATION_UNAVAILABLE / EVALUATION_MISMATCH).
 * - totalStrokes must match the canonical VERIFIED stroke set (always-on).
 * - userStrokes points must stay in the normalized [0,1] contract.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import {
  API,
  agentFor,
  buildPassedAttempt,
  findSeededCharacter,
  registerUser,
} from './support/fixtures';

/** Load reference stroke geometry for a character (strokes column or asset file). */
async function loadReferenceStrokes(characterId: string, datasetVersion: string) {
  const set = await getDb().characterStrokeSet.findFirst({
    where: { characterId, datasetVersion, qualityStatus: 'VERIFIED' },
    select: { assetKey: true, strokes: true, strokeCount: true },
  });
  if (!set) throw new Error('no VERIFIED stroke set for fixture character');

  let refStrokes: Array<{
    centerline: Array<{ x: number; y: number }>;
  }> | null =
    Array.isArray(set.strokes) && set.strokes.length > 0
      ? (set.strokes as typeof refStrokes)
      : null;

  if (!refStrokes && set.assetKey) {
    const key = set.assetKey.replace(/^\/+/, '').replace(/^strokes\//, '');
    const roots = [
      process.env.STROKE_ASSETS_DIR,
      resolve(process.cwd(), 'apps/api/public/strokes'),
      resolve(process.cwd(), 'public/strokes'),
    ].filter((r): r is string => Boolean(r));
    for (const root of roots) {
      const absolute = resolve(root, key);
      if (existsSync(absolute)) {
        const asset = JSON.parse(readFileSync(absolute, 'utf8')) as {
          strokes?: typeof refStrokes;
        };
        refStrokes = asset.strokes ?? null;
        break;
      }
    }
  }

  if (!refStrokes?.length) throw new Error('no reference geometry for fixture character');
  return refStrokes;
}

/** Build userStrokes that follow the reference centerlines (should evaluate PASSED). */
async function buildMatchingUserStrokes(characterId: string, datasetVersion: string) {
  const refStrokes = await loadReferenceStrokes(characterId, datasetVersion);
  return refStrokes.map((ref, i) => ({
    id: `stroke-${i}`,
    points: ref.centerline.map((p, j) => ({
      x: Math.min(1, Math.max(0, p.x)),
      y: Math.min(1, Math.max(0, p.y)),
      timestamp: 1000 + j * 16,
      pressure: 0.5,
    })),
    startedAt: 1000,
    endedAt: 1000 + ref.centerline.length * 16,
  }));
}

describe('practice attempts (idempotency)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;
  let userId: string;
  let characterId: string;
  let datasetVersion: string;
  let totalStrokes: number;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
    const user = await registerUser(agent);
    userId = user.id;

    const character = await findSeededCharacter('ja');
    characterId = character.id;
    datasetVersion = character.datasetVersion;
    totalStrokes = character.strokeCount;
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  it('rejects unauthenticated submissions with 401', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    const res = await agentFor(app)
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(401);
  });

  it('saves a valid attempt and returns saved=true', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: expect.any(String),
      result: 'PASSED',
      overallScore: 95,
      saved: true,
    });

    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(1);

    // Flag off (default): browser-side verdict is recorded as CLIENT_LOCAL.
    const row = await getDb().writingAttempt.findFirst({
      where: { idempotencyKey: payload.idempotencyKey },
      select: { evaluationSource: true },
    });
    expect(row?.evaluationSource).toBe('CLIENT_LOCAL');
  });

  it('rejects submissions missing the Idempotency-Key header (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    const res = await agent.post(`${API}/practice/attempts`).send(payload);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IDEMPOTENCY_HEADER_INVALID');
  });

  it('rejects a header that does not match body.idempotencyKey (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', randomUUID())
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('IDEMPOTENCY_HEADER_INVALID');

    // Nothing persisted under the body key when the header is rejected.
    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(0);
  });

  it('replays the same attempt for a repeated idempotency key without a second row', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    const first = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.saved).toBe(true);

    // Same key, same body — PRD 20.6 requires a single persisted row.
    const second = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(second.status).toBe(201);
    expect(second.body.data.saved).toBe(false);
    expect(second.body.data.id).toBe(first.body.data.id);

    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(1);
  });

  it('returns 409 IDEMPOTENCY_CONFLICT when the same key carries a different payload', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    const first = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);
    expect(first.status).toBe(201);

    // Same key, different overallScore (still structurally valid: >= pass
    // threshold) — not a replay, a conflict.
    const conflicting = { ...payload, overallScore: 80 };
    const second = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(conflicting);

    expect(second.status).toBe(409);
    expect(second.body.code).toBe('IDEMPOTENCY_CONFLICT');

    // Still exactly one row under that key.
    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(1);
  });

  it('stores one row per distinct idempotency key', async () => {
    const a = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    const b = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });

    await agent.post(`${API}/practice/attempts`).set('Idempotency-Key', a.idempotencyKey).send(a);
    await agent.post(`${API}/practice/attempts`).set('Idempotency-Key', b.idempotencyKey).send(b);

    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: { in: [a.idempotencyKey, b.idempotencyKey] } },
    });
    expect(rows).toBe(2);
  });

  it('rejects payloads that fail stroke-level validation (PRD 20.6)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    // Claim a pass while one stroke result failed — inconsistent summary.
    payload.strokeResults[0].passed = false;
    payload.strokeResults[0].errors = ['SHAPE_MISMATCH'];
    payload.passedStrokes = totalStrokes - 1;
    payload.mistakeCount = 1;
    payload.result = 'PASSED';

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Attempt payload failed validation');
  });

  // ---------------------------------------------------------------------------
  // Forged-payload evaluation contract (PRD 20.6 + ADR-002 second-pass review)
  // ---------------------------------------------------------------------------

  it('rejects PASSED with empty strokeResults (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    payload.strokeResults = [];

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Attempt payload failed validation');
    expect(res.body.code).toBe('INVALID_STROKE_RESULTS');
  });

  it('rejects PASSED with a missing stroke index (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    // Drop the last stroke result — coverage gap while still claiming PASSED.
    payload.strokeResults = payload.strokeResults.slice(0, totalStrokes - 1);

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Attempt payload failed validation');
    expect(res.body.code).toBe('INVALID_STROKE_RESULTS');
  });

  it('rejects PASSED with a duplicate stroke index (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    // Force a genuine duplicate by repeating the first stroke result.
    // Overwriting the last slot is a no-op on single-stroke characters,
    // so build the duplicate array explicitly.
    payload.strokeResults = [
      { ...payload.strokeResults[0] },
      { ...payload.strokeResults[0] },
    ];

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Attempt payload failed validation');
    expect(res.body.code).toBe('INVALID_STROKE_RESULTS');
  });

  it('rejects NEEDS_IMPROVEMENT with a duplicate stroke index (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    // Partial results are allowed for NEEDS_IMPROVEMENT, but indices must
    // still be unique and in range.
    payload.strokeResults = payload.strokeResults.slice(0, Math.max(1, totalStrokes - 1));
    payload.strokeResults[1] = { ...payload.strokeResults[0] };
    payload.passedStrokes = 0;
    payload.mistakeCount = payload.strokeResults.length;
    payload.result = 'NEEDS_IMPROVEMENT';

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Attempt payload failed validation');
    expect(res.body.code).toBe('INVALID_STROKE_RESULTS');
  });

  it('rejects unknown dataset versions with UNKNOWN_DATASET_VERSION', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion: 'not-a-real-version',
      totalStrokes,
    });

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ code: 'UNKNOWN_DATASET_VERSION' });
  });

  // ---------------------------------------------------------------------------
  // PR-1 F-02: totalStrokes must match the canonical VERIFIED stroke set
  // ---------------------------------------------------------------------------

  it('rejects PASSED with totalStrokes mismatching the canonical stroke count (400)', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes: totalStrokes + 1,
    });

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TOTAL_STROKES_MISMATCH');

    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(0);
  });

  // ---------------------------------------------------------------------------
  // PR-1 F-17: unpublished characters are not practiceable (404)
  // ---------------------------------------------------------------------------

  it('rejects attempts against an unpublished character with 404', async () => {
    const draft = await getDb().character.create({
      data: {
        glyph: '測',
        unicodeSequence: 'U+6E2C-PR1',
        languageCode: 'ja',
        scriptVariant: 'JAPANESE_KANJI',
        meaningSummary: 'draft character for integrity tests',
        strokeCount: 1,
        status: 'DRAFT',
      },
    });

    const payload = buildPassedAttempt({
      characterId: draft.id,
      datasetVersion,
      totalStrokes: 1,
    });

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(404);

    await getDb().character.delete({ where: { id: draft.id } });
  });

  // ---------------------------------------------------------------------------
  // PR-1 F-21: userStrokes normalized-coordinate contract
  // ---------------------------------------------------------------------------

  it('rejects userStrokes points outside [0,1] with USER_STROKES_OUT_OF_RANGE', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
    });
    payload.userStrokes = [
      {
        id: 'stroke-0',
        points: [{ x: 1.5, y: 0.5, timestamp: 1000 }],
        startedAt: 1000,
        endedAt: 1000,
      },
    ];

    const res = await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('USER_STROKES_OUT_OF_RANGE');

    const rows = await getDb().writingAttempt.count({
      where: { idempotencyKey: payload.idempotencyKey },
    });
    expect(rows).toBe(0);
  });

  it('lists the caller attempts after submission', async () => {
    const payload = buildPassedAttempt({
      characterId,
      datasetVersion,
      totalStrokes,
      idempotencyKey: randomUUID(),
    });
    await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', payload.idempotencyKey)
      .send(payload);

    const res = await agent.get(`${API}/practice/attempts?characterId=${characterId}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.page).toMatchObject({ limit: expect.any(Number) });
  });

  // ---------------------------------------------------------------------------
  // Server-side evaluation verification (SERVER_EVAL_VERIFY) — F-01 fail-closed
  // ---------------------------------------------------------------------------

  describe('server-side evaluation verification', () => {
    const originalEnv = process.env.SERVER_EVAL_VERIFY;

    beforeEach(() => {
      process.env.SERVER_EVAL_VERIFY = 'true';
    });

    afterEach(() => {
      process.env.SERVER_EVAL_VERIFY = originalEnv;
    });

    it('accepts a matching attempt and records evaluationSource=SERVER', async () => {
      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      payload.userStrokes = await buildMatchingUserStrokes(characterId, datasetVersion);

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(201);

      const row = await getDb().writingAttempt.findFirst({
        where: { idempotencyKey: payload.idempotencyKey },
        select: { evaluationSource: true },
      });
      expect(row?.evaluationSource).toBe('SERVER');
    });

    it('rejects missing userStrokes with EVALUATION_REQUIRED (fail closed)', async () => {
      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      // No userStrokes field.

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('EVALUATION_REQUIRED');

      const rows = await getDb().writingAttempt.count({
        where: { idempotencyKey: payload.idempotencyKey },
      });
      expect(rows).toBe(0);
    });

    it('rejects forged PASSED with EVALUATION_MISMATCH and persists nothing', async () => {
      const progressBefore = await getDb().userCharacterProgress.findUnique({
        where: { userId_characterId: { userId, characterId } },
        select: { practiceCount: true, successfulCount: true },
      });

      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      // Wrong trajectory: a vertical line far from the horizontal reference.
      payload.userStrokes = Array.from({ length: totalStrokes }, (_, i) => ({
        id: `forged-${i}`,
        points: [
          { x: 0.05, y: 0.05, timestamp: 1000 },
          { x: 0.05, y: 0.95, timestamp: 1100 },
        ],
        startedAt: 1000,
        endedAt: 1100,
      }));

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('EVALUATION_MISMATCH');

      // No orphan attempt row.
      const rows = await getDb().writingAttempt.count({
        where: { idempotencyKey: payload.idempotencyKey },
      });
      expect(rows).toBe(0);

      // No mastery/counter change for this character.
      const progressAfter = await getDb().userCharacterProgress.findUnique({
        where: { userId_characterId: { userId, characterId } },
        select: { practiceCount: true, successfulCount: true },
      });
      expect(progressAfter).toEqual(progressBefore);
    });

    it('rejects when no VERIFIED stroke set exists with EVALUATION_UNAVAILABLE', async () => {
      const source = await getDb().datasetSource.findFirst({
        select: { id: true },
      });
      if (!source) throw new Error('no dataset source seeded');

      const unverifiedVersion = `unverified-${randomUUID().slice(0, 8)}`;
      await getDb().characterStrokeSet.create({
        data: {
          characterId,
          sourceId: source.id,
          writingStandard: `test-unverified-${unverifiedVersion}`,
          datasetVersion: unverifiedVersion,
          strokeCount: totalStrokes,
          coordinateSystem: { width: 109, height: 109 },
          assetKey: `JAPANESE_KANJI/${characterId}/${unverifiedVersion}/missing.json`,
          checksum: 'test-unverified',
          directionVerified: false,
          qualityStatus: 'UNVERIFIED',
        },
      });

      const payload = buildPassedAttempt({
        characterId,
        datasetVersion: unverifiedVersion,
        totalStrokes,
      });
      payload.userStrokes = await buildMatchingUserStrokes(characterId, datasetVersion);

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('EVALUATION_UNAVAILABLE');

      const rows = await getDb().writingAttempt.count({
        where: { idempotencyKey: payload.idempotencyKey },
      });
      expect(rows).toBe(0);

      await getDb().characterStrokeSet.deleteMany({
        where: { datasetVersion: unverifiedVersion },
      });
    });

    it('skips verification when SERVER_EVAL_VERIFY is false', async () => {
      process.env.SERVER_EVAL_VERIFY = 'false';

      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      payload.userStrokes = Array.from({ length: totalStrokes }, () => ({
        id: 'bad-stroke',
        points: [], // Would fail server eval if the flag were on
        startedAt: 0,
        endedAt: 0,
      }));

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      // Succeeds because verification is disabled; verdict stays CLIENT_LOCAL.
      expect(res.status).toBe(201);

      const row = await getDb().writingAttempt.findFirst({
        where: { idempotencyKey: payload.idempotencyKey },
        select: { evaluationSource: true },
      });
      expect(row?.evaluationSource).toBe('CLIENT_LOCAL');
    });
  });
});
