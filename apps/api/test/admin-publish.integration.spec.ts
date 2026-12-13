/**
 * Integration: admin stroke-data publish flow (PRD sections 20.9, 21.3-21.5,
 * 29.1-29.3).
 *
 * Flow under test: import (draft) -> validate -> publish (VERIFIED), then the
 * public endpoint serves the published asset. Every mutating step must also
 * append an admin audit log entry.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import {
  API,
  SEEDED_ADMIN,
  agentFor,
  findSeededCharacter,
  loginUser,
  registerUser,
  uniqueEmail,
} from './support/fixtures';

describe('admin stroke-data publish flow', () => {
  let app: INestApplication;
  let adminAgent: ReturnType<typeof agentFor>;
  let characterId: string;
  let characterStrokeCount: number;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();

    adminAgent = agentFor(app);
    await loginUser(adminAgent, SEEDED_ADMIN.email, SEEDED_ADMIN.password);

    const character = await findSeededCharacter('ja');
    characterId = character.id;
    characterStrokeCount = character.strokeCount;
  });

  afterAll(async () => {
    try {
      // This suite runs against the shared dev database. Publish supersedes
      // the previous VERIFIED set, so without cleanup every run leaves a
      // synthetic `it-*` asset as the character's published stroke data and
      // the public endpoint serves an assetUrl with no file on disk (E2E
      // canvas never mounts). Remove everything this suite created and put
      // the seed asset back as VERIFIED.
      await getDb().characterStrokeSet.deleteMany({
        where: { source: { name: { startsWith: 'integration-test-source-' } } },
      });
      await getDb().datasetSource.deleteMany({
        where: { name: { startsWith: 'integration-test-source-' } },
      });

      const seedSet = await getDb().characterStrokeSet.findFirst({
        where: {
          characterId,
          datasetVersion: { not: { startsWith: 'it-' } },
          NOT: { datasetVersion: { startsWith: 'unvalidated-' } },
          assetKey: { not: { startsWith: '/strokes/' } },
        },
        orderBy: { createdAt: 'asc' },
      });
      if (seedSet && seedSet.qualityStatus !== 'VERIFIED') {
        await getDb().characterStrokeSet.update({
          where: { id: seedSet.id },
          data: { qualityStatus: 'VERIFIED' },
        });
        await getDb().characterStrokeSet.updateMany({
          where: {
            characterId,
            id: { not: seedSet.id },
            qualityStatus: 'VERIFIED',
          },
          data: { qualityStatus: 'REVIEWED' },
        });
      }
    } finally {
      await app?.close();
      await closeDb();
    }
  });

  function buildImportPayload(datasetVersion: string) {
    const strokes = Array.from({ length: characterStrokeCount }, (_, i) => ({
      index: i,
      centerline: [
        { x: 0.1, y: 0.1 },
        { x: 0.5, y: 0.5 },
        { x: 0.9, y: 0.9 },
      ],
      startAnchor: { x: 0.1, y: 0.1 },
      endAnchor: { x: 0.9, y: 0.9 },
      directionVerified: true,
      qualityStatus: 'UNVERIFIED',
    }));

    return {
      characterId,
      scriptVariant: 'JAPANESE_KANJI',
      writingStandard: 'JAPANESE_STANDARD',
      datasetVersion,
      coordinateSystem: { width: 1024, height: 1024 },
      strokeCount: characterStrokeCount,
      strokes,
      source: {
        name: `integration-test-source-${datasetVersion}`,
        license: 'CC0-1.0',
        notes: 'synthetic geometry for integration tests',
      },
    };
  }

  it('forbids non-admin users with 403', async () => {
    const learner = agentFor(app);
    await registerUser(learner);

    const res = await learner
      .post(`${API}/admin/stroke-data/import`)
      .send(buildImportPayload(`learner-${randomUUID().slice(0, 8)}`));

    expect(res.status).toBe(403);
  });

  it('forbids unauthenticated requests with 401', async () => {
    const res = await agentFor(app)
      .post(`${API}/admin/stroke-data/import`)
      .send(buildImportPayload(`anon-${randomUUID().slice(0, 8)}`));

    expect(res.status).toBe(401);
  });

  it('runs the full import -> validate -> publish flow with audit entries', async () => {
    const datasetVersion = `it-${Date.now()}`;

    // 1) Import creates a draft stroke set (PRD 21.3).
    const imported = await adminAgent
      .post(`${API}/admin/stroke-data/import`)
      .send(buildImportPayload(datasetVersion));

    expect(imported.status).toBe(201);
    const strokeSetId = imported.body.data.strokeSetId as string;
    expect(strokeSetId).toBeTruthy();

    const draft = await getDb().characterStrokeSet.findUnique({
      where: { id: strokeSetId },
    });
    expect(draft).not.toBeNull();
    expect(draft!.datasetVersion).toBe(datasetVersion);
    expect(['UNVERIFIED', 'REVIEWED']).toContain(draft!.qualityStatus);

    // 2) Validate runs the PRD 21.4 quality checks.
    const validated = await adminAgent.post(`${API}/admin/stroke-data/${strokeSetId}/validate`);
    expect(validated.status).toBe(200);
    expect(validated.body.data.strokeSetId).toBe(strokeSetId);
    expect(typeof validated.body.data.valid).toBe('boolean');
    expect(Array.isArray(validated.body.data.issues)).toBe(true);

    // A valid asset must pass validation so publishing is possible.
    expect(validated.body.data.valid).toBe(true);

    const afterValidate = await getDb().characterStrokeSet.findUnique({
      where: { id: strokeSetId },
    });
    expect(afterValidate!.qualityStatus).toBe('REVIEWED');

    // 3) Publish promotes the asset to VERIFIED (PRD 21.5).
    const published = await adminAgent.post(`${API}/admin/stroke-data/${strokeSetId}/publish`);
    expect(published.status).toBe(200);
    expect(published.body.data).toMatchObject({
      strokeSetId,
      datasetVersion,
      publishedAt: expect.any(String),
    });

    const afterPublish = await getDb().characterStrokeSet.findUnique({
      where: { id: strokeSetId },
    });
    expect(afterPublish!.qualityStatus).toBe('VERIFIED');

    // 4) The public endpoint now serves the published version.
    const publicRead = await agentFor(app).get(`${API}/characters/${characterId}/stroke-data`);
    expect(publicRead.status).toBe(200);
    expect(publicRead.body.data.datasetVersion).toBe(datasetVersion);

    // 5) Every mutating step left an audit trail (PRD 29.3).
    const audit = await adminAgent.get(`${API}/admin/audit-logs?entityId=${strokeSetId}`);
    expect(audit.status).toBe(200);
    const actions = audit.body.data.map((entry: { action: string }) => entry.action);
    expect(actions).toEqual(
      expect.arrayContaining(['STROKE_DATA_IMPORT', 'STROKE_DATA_VALIDATE', 'STROKE_DATA_PUBLISH']),
    );
  });

  it('rejects publishing a stroke set that was never validated', async () => {
    const datasetVersion = `unvalidated-${Date.now()}`;
    const imported = await adminAgent
      .post(`${API}/admin/stroke-data/import`)
      .send(buildImportPayload(datasetVersion));
    expect(imported.status).toBe(201);

    const res = await adminAgent.post(
      `${API}/admin/stroke-data/${imported.body.data.strokeSetId}/publish`,
    );

    // PRD 21.5: only REVIEWED/VERIFIED assets may be published.
    expect(res.status).toBe(400);
  });

  it('404s when validating or publishing an unknown stroke set', async () => {
    const missingId = randomUUID();
    const validate = await adminAgent.post(`${API}/admin/stroke-data/${missingId}/validate`);
    expect(validate.status).toBe(404);

    const publish = await adminAgent.post(`${API}/admin/stroke-data/${missingId}/publish`);
    expect(publish.status).toBe(404);
  });

  it('records an audit entry when an admin creates a character', async () => {
    const glyph = `鿐${Math.floor(Math.random() * 100)}`;
    const res = await adminAgent.post(`${API}/admin/characters`).send({
      glyph,
      unicodeSequence: Array.from(glyph)
        .map((c) => c.codePointAt(0)!.toString(16).padStart(4, '0'))
        .join(' '),
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      strokeCount: 1,
      meaningSummary: 'integration test character',
      radical: '一',
      readings: [{ type: 'ONYOMI', value: 'テスト', sortOrder: 0 }],
      meanings: [{ meaning: 'test character', language: 'en', sortOrder: 0 }],
    });

    // Duplicate glyph+language+unicode should conflict (409) rather than
    // silently create a second row; a fresh glyph returns 201.
    expect([201, 409]).toContain(res.status);

    if (res.status === 201) {
      const audit = await adminAgent.get(`${API}/admin/audit-logs?action=CHARACTER_CREATE`);
      expect(audit.status).toBe(200);
      expect(audit.body.data.length).toBeGreaterThan(0);
    }
  });

  it('paginates audit logs with a cursor', async () => {
    const first = await adminAgent.get(`${API}/admin/audit-logs?limit=1`);
    expect(first.status).toBe(200);
    expect(first.body.data).toHaveLength(1);
    expect(first.body.page).toMatchObject({ limit: 1 });

    if (first.body.page.nextCursor) {
      const second = await adminAgent.get(
        `${API}/admin/audit-logs?limit=1&cursor=${encodeURIComponent(first.body.page.nextCursor)}`,
      );
      expect(second.status).toBe(200);
      expect(second.body.data).toHaveLength(1);
      expect(second.body.data[0].id).not.toBe(first.body.data[0].id);
    }

    const bad = await adminAgent.get(`${API}/admin/audit-logs?cursor=%%%`);
    expect(bad.status).toBe(400);
  });

  it('exposes the seeded admin account for login (seed sanity)', async () => {
    const agent = agentFor(app);
    const user = await loginUser(agent, SEEDED_ADMIN.email, SEEDED_ADMIN.password);
    expect(user.id).toBeTruthy();

    // And a freshly registered user is never an admin.
    const learner = agentFor(app);
    await registerUser(learner, { email: uniqueEmail('not-admin') });
    const forbidden = await learner.post(`${API}/admin/characters`).send({
      glyph: '試',
      unicodeSequence: '8a66',
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      strokeCount: 13,
    });
    expect(forbidden.status).toBe(403);
  });
});
