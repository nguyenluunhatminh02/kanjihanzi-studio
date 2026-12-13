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

    await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', a.idempotencyKey)
      .send(a);
    await agent
      .post(`${API}/practice/attempts`)
      .set('Idempotency-Key', b.idempotencyKey)
      .send(b);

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

    const res = await agent.get(
      `${API}/practice/attempts?characterId=${characterId}`,
    );

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.page).toMatchObject({ limit: expect.any(Number) });
  });
});
