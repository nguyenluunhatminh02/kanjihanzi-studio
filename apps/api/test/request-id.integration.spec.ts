/**
 * Integration: x-request-id response header (PRD 26 / observability).
 *
 * The RequestIdInterceptor must expose the request id on the response so
 * clients and log aggregation can correlate a response with server logs —
 * setting only `request.id` is not enough (the header was previously absent
 * from every response).
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb } from './support/db';

describe('x-request-id response header', () => {
  let app: INestApplication;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  it('generates a UUID x-request-id when the client sends none', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('echoes a client-supplied x-request-id back on the response', async () => {
    const res = await request(app.getHttpServer())
      .get('/health')
      .set('x-request-id', 'client-supplied-id-1')
      .expect(200);
    expect(res.headers['x-request-id']).toBe('client-supplied-id-1');
  });

  it('sets x-request-id on handler error responses too', async () => {
    // A matched route whose handler throws (404 from the service layer) —
    // unmatched routes never enter the interceptor chain, so they are out of
    // scope for this header.
    const res = await request(app.getHttpServer())
      .get('/api/v1/characters/00000000-0000-0000-0000-000000000000/stroke-data')
      .expect(404);
    expect(typeof res.headers['x-request-id']).toBe('string');
    expect(res.headers['x-request-id'].length).toBeGreaterThan(0);
  });
});
