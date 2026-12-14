/**
 * Integration: Sentence-to-Handwriting (analyze / session / complete / progress).
 *
 * Covers the public analyze path (guests allowed), ZH and JA samples,
 * session reads, character completion, progress counters and the
 * guest-session adopt (sync) flow for authenticated users.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb, getDb } from './support/db';
import { API, agentFor, registerUser, TestAgent } from './support/fixtures';

/** Sample Japanese sentence with seeded kanji + kana + punctuation. */
const ZH_SAMPLE = '我是学生。';
const JA_SAMPLE = '学生です。';

describe('sentence practice (analyze / session / complete)', () => {
  let app: INestApplication;
  let guest: TestAgent;
  let authed: TestAgent;
  let userId: string;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
    guest = agentFor(app);
    authed = agentFor(app);
    const user = await registerUser(authed);
    userId = user.id;
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  // ---------------------------------------------------------------------------
  // Analyze
  // ---------------------------------------------------------------------------

  describe('POST /sentence-practice/analyze', () => {
    it('accepts a ZH sample without authentication (guest session)', async () => {
      const res = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.sessionId).toEqual(expect.any(String));
      expect(data.guestToken).toEqual(expect.any(String));
      expect(data.originalText).toBe(ZH_SAMPLE);
      expect(data.totalCharacters).toBeGreaterThan(0);
      expect(Array.isArray(data.characters)).toBe(true);
      expect(data.characters.length).toBe(data.totalCharacters);

      // Session row is a guest session (userId null) with a stored secret.
      const session = await getDb().sentencePracticeSession.findUnique({
        where: { id: data.sessionId },
      });
      expect(session).not.toBeNull();
      expect(session?.userId).toBeNull();
      expect(session?.language).toBe('zh');
      expect(session?.guestToken).toBe(data.guestToken);

      // Character rows exist and cover non-punctuation tokens.
      const rows = await getDb().sentencePracticeCharacter.findMany({
        where: { sessionId: data.sessionId },
        orderBy: { position: 'asc' },
      });
      expect(rows.length).toBe(data.totalCharacters);
      // "。" is punctuation and must not produce a practice row.
      expect(rows.some((r) => r.character === '。')).toBe(false);
      // "我" resolves to a published ZH character in the seed.
      const wo = rows.find((r) => r.character === '我');
      expect(wo).toBeDefined();
      expect(wo?.characterId).not.toBeNull();
      expect(wo?.practiceStatus).toBe('NOT_STARTED');
      expect(wo?.strokeDataStatus).toBe('AVAILABLE');
      expect(data.practiceableCharacters).toBeGreaterThan(0);
      expect(data.unsupportedCharacters).toBe(data.totalCharacters - data.practiceableCharacters);
    });

    it('accepts a JA sample without authentication', async () => {
      const res = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: JA_SAMPLE, language: 'ja', scriptVariant: 'JAPANESE_KANJI' });

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.sessionId).toEqual(expect.any(String));
      expect(data.totalCharacters).toBeGreaterThan(0);

      const rows = await getDb().sentencePracticeCharacter.findMany({
        where: { sessionId: data.sessionId },
      });
      // "学"/"生" are published JA kanji in the seed; kana are unsupported.
      const gaku = rows.find((r) => r.character === '学');
      expect(gaku).toBeDefined();
      expect(gaku?.characterId).not.toBeNull();
      expect(gaku?.strokeDataStatus).toBe('AVAILABLE');

      const session = await getDb().sentencePracticeSession.findUnique({
        where: { id: data.sessionId },
      });
      expect(session?.language).toBe('ja');
      expect(session?.scriptVariant).toBe('JAPANESE_KANJI');
      expect(session?.userId).toBeNull();
    });

    it('rejects mismatched language/scriptVariant', async () => {
      const res = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: '你好', language: 'ja', scriptVariant: 'CHINESE_SIMPLIFIED' });
      expect(res.status).toBe(400);
    });

    it('rejects an empty body', async () => {
      const res = await guest.post(`${API}/sentence-practice/analyze`).send({});
      expect(res.status).toBe(400);
    });

    it('binds the session to the signed-in user when authenticated', async () => {
      const res = await authed
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });

      expect(res.status).toBe(201);
      // Authenticated sessions do not issue a guest token.
      expect(res.body.data.guestToken).toBeUndefined();
      const session = await getDb().sentencePracticeSession.findUnique({
        where: { id: res.body.data.sessionId },
      });
      expect(session?.userId).toBe(userId);
      expect(session?.guestToken).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Session reads
  // ---------------------------------------------------------------------------

  describe('GET /sentence-practice/sessions/:sessionId', () => {
    let sessionId: string;
    let guestToken: string;

    beforeAll(async () => {
      const res = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });
      sessionId = res.body.data.sessionId;
      guestToken = res.body.data.guestToken;
      expect(guestToken).toEqual(expect.any(String));
    });

    it('returns session + characters + attempts + progress', async () => {
      const res = await guest
        .get(`${API}/sentence-practice/sessions/${sessionId}`)
        .set('X-Sentence-Guest-Token', guestToken);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.session.id).toBe(sessionId);
      expect(data.session.userId).toBeNull();
      expect(Array.isArray(data.characters)).toBe(true);
      expect(Array.isArray(data.attempts)).toBe(true);
      expect(data.progress).toMatchObject({
        completed: expect.any(Number),
        total: expect.any(Number),
        practiceable: expect.any(Number),
        percent: expect.any(Number),
      });
      expect(data.progress.total).toBe(data.characters.length);
      expect(data.progress.completed).toBe(0);
      expect(data.progress.percent).toBe(0);
    });

    it('403s without the guest token', async () => {
      const res = await guest.get(`${API}/sentence-practice/sessions/${sessionId}`);
      expect(res.status).toBe(403);
    });

    it('403s with a wrong guest token', async () => {
      const res = await guest
        .get(`${API}/sentence-practice/sessions/${sessionId}`)
        .set('X-Sentence-Guest-Token', 'wrong-token');
      expect(res.status).toBe(403);
    });

    it('lists characters ordered by position', async () => {
      const res = await guest
        .get(`${API}/sentence-practice/sessions/${sessionId}/characters`)
        .set('X-Sentence-Guest-Token', guestToken);

      expect(res.status).toBe(200);
      const chars = res.body.data;
      expect(Array.isArray(chars)).toBe(true);
      expect(chars.length).toBeGreaterThan(0);
      for (let i = 1; i < chars.length; i += 1) {
        expect(chars[i].position).toBeGreaterThan(chars[i - 1].position);
      }
    });

    it('returns progress counters', async () => {
      const res = await guest
        .get(`${API}/sentence-practice/sessions/${sessionId}/progress`)
        .set('X-Sentence-Guest-Token', guestToken);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        completed: 0,
        total: expect.any(Number),
        practiceable: expect.any(Number),
        percent: 0,
      });
    });

    it('404s for an unknown session id', async () => {
      const res = await guest.get(
        `${API}/sentence-practice/sessions/00000000-0000-4000-8000-000000000000`,
      );
      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // Complete + progress
  // ---------------------------------------------------------------------------

  describe('POST .../characters/:position/complete', () => {
    /** Guest session — only used to assert the guest-token auth gate. */
    let guestSessionId: string;
    let guestToken: string;
    /** Authenticated session — completion requires a real writing attempt. */
    let sessionId: string;
    let practiceablePosition: number;
    let practiceableCharacterId: string;
    /** A second practiceable character (used for the mismatch case). */
    let otherCharacterId: string;

    /**
     * Insert a writing_attempts row directly so tests can control
     * result / ownership / character without going through the evaluator.
     */
    async function insertWritingAttempt(opts: {
      characterId: string;
      result?: 'PASSED' | 'NEEDS_IMPROVEMENT' | 'INCOMPLETE';
      ownerId?: string;
    }) {
      const result = opts.result ?? 'PASSED';
      const passed = result === 'PASSED';
      return getDb().writingAttempt.create({
        data: {
          userId: opts.ownerId ?? userId,
          characterId: opts.characterId,
          attemptMode: 'FREEHAND',
          datasetVersion: 'test-dataset',
          algorithmVersion: 'stroke-eval-1.0.0',
          totalStrokes: 2,
          passedStrokes: passed ? 2 : 0,
          mistakeCount: passed ? 0 : 2,
          overallScore: passed ? 95 : 40,
          result,
          durationMs: 4_000,
          idempotencyKey: randomUUID(),
        },
      });
    }

    beforeAll(async () => {
      const guestRes = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });
      guestSessionId = guestRes.body.data.sessionId;
      guestToken = guestRes.body.data.guestToken;

      const res = await authed
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });
      sessionId = res.body.data.sessionId;

      const chars = await getDb().sentencePracticeCharacter.findMany({
        where: { sessionId, characterId: { not: null } },
        orderBy: { position: 'asc' },
        take: 2,
      });
      expect(chars.length).toBeGreaterThanOrEqual(2);
      practiceablePosition = chars[0].position;
      practiceableCharacterId = chars[0].characterId!;
      otherCharacterId = chars[1].characterId!;
    });

    it('403s complete without the guest token', async () => {
      const res = await guest
        .post(
          `${API}/sentence-practice/sessions/${guestSessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: randomUUID() });
      expect(res.status).toBe(403);
    });

    it('404s for a position with no character row', async () => {
      const res = await authed
        .post(`${API}/sentence-practice/sessions/${sessionId}/characters/9999/complete`)
        .send({});
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ code: 'NOT_FOUND' });
    });

    it('400 MISSING_ATTEMPT when writingAttemptId is absent', async () => {
      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'MISSING_ATTEMPT' });

      // Nothing was mutated by the rejected call.
      const row = await getDb().sentencePracticeCharacter.findUnique({
        where: { sessionId_position: { sessionId, position: practiceablePosition } },
      });
      expect(row?.practiceStatus).toBe('NOT_STARTED');
    });

    it('400 ATTEMPT_NOT_PASSED when the attempt did not pass', async () => {
      const attempt = await insertWritingAttempt({
        characterId: practiceableCharacterId,
        result: 'NEEDS_IMPROVEMENT',
      });

      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: attempt.id });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'ATTEMPT_NOT_PASSED' });

      const row = await getDb().sentencePracticeCharacter.findUnique({
        where: { sessionId_position: { sessionId, position: practiceablePosition } },
      });
      expect(row?.practiceStatus).toBe('NOT_STARTED');
    });

    it('400 ATTEMPT_CHARACTER_MISMATCH when the attempt belongs to another character', async () => {
      const attempt = await insertWritingAttempt({ characterId: otherCharacterId });

      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: attempt.id });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'ATTEMPT_CHARACTER_MISMATCH' });
    });

    it('400 ATTEMPT_NOT_FOUND when the attempt is owned by another user', async () => {
      const other = agentFor(app);
      const otherUser = await registerUser(other);
      const attempt = await insertWritingAttempt({
        characterId: practiceableCharacterId,
        ownerId: otherUser.id,
      });

      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: attempt.id });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'ATTEMPT_NOT_FOUND' });
    });

    it('400 MISSING_ATTEMPT for a guest session with an empty body', async () => {
      const res = await guest
        .post(
          `${API}/sentence-practice/sessions/${guestSessionId}/characters/${practiceablePosition}/complete`,
        )
        .set('X-Sentence-Guest-Token', guestToken)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'MISSING_ATTEMPT' });
    });

    it('guest completes with explicit clientResult PASSED (client-side evaluation)', async () => {
      const res = await guest
        .post(
          `${API}/sentence-practice/sessions/${guestSessionId}/characters/${practiceablePosition}/complete`,
        )
        .set('X-Sentence-Guest-Token', guestToken)
        .send({ clientResult: 'PASSED' });

      expect(res.status).toBe(200);
      expect(res.body.data.progress.completed).toBeGreaterThanOrEqual(1);

      const row = await getDb().sentencePracticeCharacter.findUnique({
        where: {
          sessionId_position: {
            sessionId: guestSessionId,
            position: practiceablePosition,
          },
        },
      });
      expect(row?.practiceStatus).toBe('COMPLETED');
    });

    it('marks one character COMPLETED and links the PASSED writing attempt', async () => {
      const attempt = await insertWritingAttempt({ characterId: practiceableCharacterId });

      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: attempt.id });

      expect(res.status).toBe(200);
      expect(res.body.data.session.id).toBe(sessionId);
      expect(res.body.data.progress.completed).toBe(1);
      expect(res.body.data.progress.percent).toBeGreaterThanOrEqual(0);

      const row = await getDb().sentencePracticeCharacter.findUnique({
        where: { sessionId_position: { sessionId, position: practiceablePosition } },
      });
      expect(row?.practiceStatus).toBe('COMPLETED');

      const attempts = await getDb().sentencePracticeAttempt.findMany({
        where: { sessionId, sentenceCharacterId: row!.id },
      });
      expect(attempts).toHaveLength(1);
      expect(attempts[0].completedAt).not.toBeNull();
      expect(attempts[0].writingAttemptId).toBe(attempt.id);

      // Session lifecycle flipped to IN_PROGRESS (not yet all completed).
      const session = await getDb().sentencePracticeSession.findUnique({
        where: { id: sessionId },
      });
      expect(['IN_PROGRESS', 'COMPLETED']).toContain(session?.status);
    });

    it('is idempotent-ish: completing again creates another attempt row', async () => {
      const attempt = await insertWritingAttempt({ characterId: practiceableCharacterId });

      const res = await authed
        .post(
          `${API}/sentence-practice/sessions/${sessionId}/characters/${practiceablePosition}/complete`,
        )
        .send({ writingAttemptId: attempt.id });

      expect(res.status).toBe(200);
      const attempts = await getDb().sentencePracticeAttempt.count({
        where: { sessionId },
      });
      expect(attempts).toBeGreaterThanOrEqual(2);
    });
  });

  // ---------------------------------------------------------------------------
  // Sync (adopt guest session)
  // ---------------------------------------------------------------------------

  describe('POST /sentence-practice/sessions/:sessionId/sync', () => {
    let guestSessionId: string;
    let guestToken: string;

    beforeAll(async () => {
      const res = await guest
        .post(`${API}/sentence-practice/analyze`)
        .send({ text: ZH_SAMPLE, language: 'zh', scriptVariant: 'CHINESE_SIMPLIFIED' });
      guestSessionId = res.body.data.sessionId;
      guestToken = res.body.data.guestToken;
    });

    it('requires authentication', async () => {
      const res = await guest
        .post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`)
        .set('X-Sentence-Guest-Token', guestToken);
      expect(res.status).toBe(401);
    });

    it('403s when the guest token is missing or wrong', async () => {
      const noToken = await authed.post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`);
      expect(noToken.status).toBe(403);

      const badToken = await authed
        .post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`)
        .set('X-Sentence-Guest-Token', 'wrong');
      expect(badToken.status).toBe(403);
    });

    it('adopts a guest session for the signed-in user', async () => {
      const res = await authed
        .post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`)
        .set('X-Sentence-Guest-Token', guestToken);

      expect(res.status).toBe(200);
      expect(res.body.data.userId).toBe(userId);

      const session = await getDb().sentencePracticeSession.findUnique({
        where: { id: guestSessionId },
      });
      expect(session?.userId).toBe(userId);
    });

    it('is idempotent when the session is already owned', async () => {
      const res = await authed.post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`);
      expect(res.status).toBe(200);
      expect(res.body.data.userId).toBe(userId);
    });

    it('403s when another user tries to adopt an owned session', async () => {
      const other = agentFor(app);
      await registerUser(other);
      const res = await other.post(`${API}/sentence-practice/sessions/${guestSessionId}/sync`);
      expect(res.status).toBe(403);
    });

    it('403s when a guest reads a user-owned session', async () => {
      const res = await guest
        .get(`${API}/sentence-practice/sessions/${guestSessionId}`)
        .set('X-Sentence-Guest-Token', guestToken);
      expect(res.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // Optional create endpoint
  // ---------------------------------------------------------------------------

  describe('POST /sentence-practice/sessions (optional create)', () => {
    it('creates a session and returns the full payload', async () => {
      const res = await guest
        .post(`${API}/sentence-practice/sessions`)
        .send({ text: JA_SAMPLE, language: 'ja', scriptVariant: 'JAPANESE_KANJI' });

      expect(res.status).toBe(201);
      expect(res.body.data.session.language).toBe('ja');
      expect(Array.isArray(res.body.data.characters)).toBe(true);
      expect(res.body.data.progress).toMatchObject({
        completed: 0,
        total: expect.any(Number),
        practiceable: expect.any(Number),
        percent: 0,
      });
    });
  });
});
