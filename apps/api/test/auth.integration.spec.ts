/**
 * Integration: authentication (PRD sections 20.2, 22.1).
 * register / login / logout against a real database session store.
 */
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from './support/app';
import { assertDatabaseReachable, closeDb } from './support/db';
import { API, agentFor, loginUser, registerUser, uniqueEmail } from './support/fixtures';

describe('auth (register / login)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    await assertDatabaseReachable();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
    await closeDb();
  });

  it('registers a new learner, returns the profile and sets the session cookie', async () => {
    const agent = agentFor(app);
    const email = uniqueEmail('register');
    const password = 'Str0ngTestPass1';

    const res = await agent
      .post(`${API}/auth/register`)
      .send({ email, password, displayName: 'Register Test' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      email,
      displayName: 'Register Test',
    });
    // Never leak credential material in the response body (PRD 22.1).
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(password);

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.join(';')).toContain('kh_session');

    // Duplicate registration for the same address must be rejected with 409.
    // Sent from this suite's single client IP, so it shares the register
    // rate-limit bucket: keeping it here keeps the suite within the
    // PRD 22.4 limit of 5 registrations per minute per IP.
    const dup = await agentFor(app)
      .post(`${API}/auth/register`)
      .send({ email, password: 'Str0ngTestPass1', displayName: 'Duplicate' });

    expect(dup.status).toBe(409);
    expect(dup.body).toMatchObject({ statusCode: 409 });
  });

  it('rejects passwords that violate the password policy', async () => {
    const res = await agentFor(app)
      .post(`${API}/auth/register`)
      .send({
        email: uniqueEmail('weak'),
        password: 'short',
        displayName: 'Weak Password',
      });

    expect(res.status).toBe(400);
    expect(res.body.statusCode).toBe(400);
  });

  it('logs in with correct credentials and rejects wrong ones', async () => {
    const email = uniqueEmail('login');
    const password = 'Str0ngTestPass1';
    await registerUser(agentFor(app), { email, password });

    const bad = await agentFor(app)
      .post(`${API}/auth/login`)
      .send({ email, password: 'WrongPass123' });
    expect(bad.status).toBe(401);

    const agent = agentFor(app);
    const user = await loginUser(agent, email, password);
    expect(user.id).toBeTruthy();

    // The session cookie must now authenticate a protected read.
    const me = await agent.get(`${API}/users/me`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ email });
  });

  it('logs out and revokes the session server-side', async () => {
    const agent = agentFor(app);
    const email = uniqueEmail('logout');
    const password = 'Str0ngTestPass1';
    await registerUser(agent, { email, password });

    const out = await agent.post(`${API}/auth/logout`);
    expect(out.status).toBe(200);
    expect(out.body.data).toEqual({ loggedOut: true });

    // Replaying the revoked cookie must fail.
    const me = await agent.get(`${API}/users/me`);
    expect(me.status).toBe(401);
  });
});
