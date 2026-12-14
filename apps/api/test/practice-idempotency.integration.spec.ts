/**
 * Integration: practice attempts with idempotency (PRD sections 20.6, 24.2).
 *
 * The core guarantee under test: submitting the same Idempotency-Key twice
 * persists exactly one writing_attempts row and replays the first response.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import {
  API,
  agentFor,
  buildPassedAttempt,
  findSeededCharacter,
  registerUser,
} from './support/fixtures';

describe('practice attempts (idempotency)', () => {
  let app: INestApplication;
  let agent: ReturnType<typeof agentFor>;
  let characterId: string;
  let datasetVersion: string;
  let totalStrokes: number;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    agent = agentFor(app);
    await registerUser(agent);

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
  // Server-side evaluation verification (SERVER_EVAL_VERIFY)
  // ---------------------------------------------------------------------------

  describe('server-side evaluation verification', () => {
    const originalEnv = process.env.SERVER_EVAL_VERIFY;

    beforeEach(() => {
      process.env.SERVER_EVAL_VERIFY = 'true';
    });

    afterEach(() => {
      process.env.SERVER_EVAL_VERIFY = originalEnv;
    });

    it('accepts a valid attempt when server eval matches client result', async () => {
      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      // Add synthetic user strokes that would evaluate to PASSED
      payload.userStrokes = Array.from({ length: totalStrokes }, (_, i) => ({
        id: `stroke-${i}`,
        points: [
          { x: 0.1 + i * 0.1, y: 0.5, timestamp: 1000 + i * 100 },
          { x: 0.9 - i * 0.1, y: 0.5, timestamp: 1100 + i * 100 },
        ],
        startedAt: 1000 + i * 100,
        endedAt: 1100 + i * 100,
      }));

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      // Should succeed (server eval may not match exactly, but won't reject
      // unless client claims PASSED and server says INCOMPLETE/NEEDS_IMPROVEMENT)
      expect(res.status).toBe(201);
    });

    it('rejects when client claims PASSED but server evaluates NEEDS_IMPROVEMENT', async () => {
      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      // Add malformed user strokes (empty array) that would fail server eval
      payload.userStrokes = Array.from({ length: totalStrokes }, () => ({
        id: 'bad-stroke',
        points: [], // Empty points -> INSUFFICIENT_COVERAGE
        startedAt: 0,
        endedAt: 0,
      }));

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('EVALUATION_MISMATCH');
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
        points: [], // Would fail server eval
        startedAt: 0,
        endedAt: 0,
      }));

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      // Should succeed because verification is disabled
      expect(res.status).toBe(201);
    });

    it('skips verification when userStrokes is not provided', async () => {
      const payload = buildPassedAttempt({
        characterId,
        datasetVersion,
        totalStrokes,
      });
      // No userStrokes field

      const res = await agent
        .post(`${API}/practice/attempts`)
        .set('Idempotency-Key', payload.idempotencyKey)
        .send(payload);

      expect(res.status).toBe(201);
    });
  });
});
