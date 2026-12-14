/**
 * Unit tests for the shared rate-limit store (in-memory + Redis + factory).
 * No real Redis is required: ioredis is mocked for RedisStore/factory tests.
 */
import {
  InMemoryStore,
  RATE_LIMIT_STORE,
  RedisStore,
  createRateLimitStore,
} from '../src/modules/rate-limit/rate-limit-store';

jest.mock('ioredis', () => {
  const instances: Array<Record<string, jest.Mock>> = [];
  const Redis = jest.fn().mockImplementation(() => {
    const client = {
      connect: jest.fn().mockResolvedValue(undefined),
      ping: jest.fn().mockResolvedValue('PONG'),
      quit: jest.fn().mockResolvedValue('OK'),
      disconnect: jest.fn(),
      on: jest.fn(),
      multi: jest.fn(),
      pexpire: jest.fn().mockResolvedValue(1),
    };
    instances.push(client);
    return client;
  });
  (Redis as unknown as { __instances: typeof instances }).__instances = instances;
  return { __esModule: true, default: Redis };
});

type MockRedisModule = {
  default: jest.Mock & { __instances: Array<Record<string, jest.Mock>> };
};

const getRedisMock = (): MockRedisModule['default'] =>
  (jest.requireMock('ioredis') as MockRedisModule).default;

describe('InMemoryStore', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('increments the count within a window', async () => {
    const store = new InMemoryStore();
    const first = await store.increment('route:ip', 60_000);
    expect(first.count).toBe(1);
    expect(first.resetAt).toBeGreaterThan(Date.now());

    const second = await store.increment('route:ip', 60_000);
    expect(second.count).toBe(2);
    expect(second.resetAt).toBe(first.resetAt);
  });

  it('resets the count after the window elapses', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    const store = new InMemoryStore();
    const first = await store.increment('route:ip', 1_000);
    expect(first.count).toBe(1);

    jest.advanceTimersByTime(1_001);

    const after = await store.increment('route:ip', 1_000);
    expect(after.count).toBe(1);
    expect(after.resetAt).toBe(Date.now() + 1_000);
  });

  it('keeps counters independent per key', async () => {
    const store = new InMemoryStore();
    await store.increment('a:1', 60_000);
    await store.increment('a:1', 60_000);
    const other = await store.increment('b:1', 60_000);
    expect(other.count).toBe(1);
  });

  it('sweeps expired buckets once maxBuckets is reached', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    // maxBuckets = 2 so the third increment triggers a sweep.
    const store = new InMemoryStore(2);
    await store.increment('expired', 1_000);
    await store.increment('kept', 60_000);

    jest.advanceTimersByTime(1_001);

    // size >= maxBuckets → sweep drops the expired bucket, then adds 'new'.
    await store.increment('new', 60_000);

    // 'expired' was removed: a fresh increment for that key restarts at 1
    // even though we never let its window lapse again after the sweep.
    const restarted = await store.increment('expired', 60_000);
    expect(restarted.count).toBe(1);

    // 'kept' survived the sweep (still in-window).
    const kept = await store.increment('kept', 60_000);
    expect(kept.count).toBe(2);
  });
});

describe('RedisStore', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  function makePipeline(execImpl: () => Promise<unknown>) {
    const pipeline = {
      incr: jest.fn(() => pipeline),
      pttl: jest.fn(() => pipeline),
      exec: jest.fn(execImpl),
    };
    return pipeline;
  }

  function makeClient(pipeline: ReturnType<typeof makePipeline>) {
    return {
      multi: jest.fn(() => pipeline),
      pexpire: jest.fn().mockResolvedValue(1),
    } as unknown as import('ioredis');
  }

  it('returns the Redis count and arms the window on a fresh key', async () => {
    const pipeline = makePipeline(async () => [
      [null, 1],
      [null, -1],
    ]);
    const client = makeClient(pipeline);
    const store = new RedisStore(client);

    const before = Date.now();
    const result = await store.increment('AuthController.login:1.2.3.4', 60_000);

    expect(pipeline.incr).toHaveBeenCalledWith('ratelimit:AuthController.login:1.2.3.4');
    expect(pipeline.pttl).toHaveBeenCalledWith('ratelimit:AuthController.login:1.2.3.4');
    expect(client.pexpire).toHaveBeenCalledWith('ratelimit:AuthController.login:1.2.3.4', 60_000);
    expect(result.count).toBe(1);
    expect(result.resetAt).toBeGreaterThanOrEqual(before + 60_000);
    expect(result.resetAt).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  it('uses the existing TTL when the key already has one', async () => {
    const pipeline = makePipeline(async () => [
      [null, 4],
      [null, 30_000],
    ]);
    const client = makeClient(pipeline);
    const store = new RedisStore(client);

    const before = Date.now();
    const result = await store.increment('route:ip', 60_000);

    expect(client.pexpire).not.toHaveBeenCalled();
    expect(result.count).toBe(4);
    expect(result.resetAt).toBeGreaterThanOrEqual(before + 30_000);
    expect(result.resetAt).toBeLessThanOrEqual(Date.now() + 30_000);
  });

  it('falls back to in-memory counting when the pipeline fails', async () => {
    const pipeline = makePipeline(() => Promise.reject(new Error('connection lost')));
    const client = makeClient(pipeline);
    const store = new RedisStore(client);

    const first = await store.increment('route:ip', 60_000);
    expect(first.count).toBe(1);

    const second = await store.increment('route:ip', 60_000);
    expect(second.count).toBe(2);
    expect(second.resetAt).toBe(first.resetAt);
  });

  it('falls back to in-memory counting when exec returns no replies', async () => {
    const pipeline = makePipeline(async () => null);
    const client = makeClient(pipeline);
    const store = new RedisStore(client);

    const result = await store.increment('route:ip', 60_000);
    expect(result.count).toBe(1);
  });

  it('falls back when the MULTI reply carries an error entry', async () => {
    const pipeline = makePipeline(async () => [
      [new Error('READONLY'), null],
      [null, null],
    ]);
    const client = makeClient(pipeline);
    const store = new RedisStore(client);

    const result = await store.increment('route:ip', 60_000);
    expect(result.count).toBe(1);
  });
});

describe('createRateLimitStore', () => {
  const originalUrl = process.env.REDIS_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = originalUrl;
    }
    jest.clearAllMocks();
  });

  it('uses the in-memory store when REDIS_URL is not set', async () => {
    delete process.env.REDIS_URL;
    const store = await createRateLimitStore();
    expect(store).toBeInstanceOf(InMemoryStore);
    expect(getRedisMock()).not.toHaveBeenCalled();
  });

  it('uses Redis when REDIS_URL is set and reachable', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';
    const store = await createRateLimitStore();
    expect(store).toBeInstanceOf(RedisStore);
    expect(getRedisMock()).toHaveBeenCalledWith(
      'redis://localhost:6379',
      expect.objectContaining({ lazyConnect: true }),
    );
    const client = getRedisMock().__instances.at(-1);
    expect(client?.connect).toHaveBeenCalled();
    expect(client?.ping).toHaveBeenCalled();
  });

  it('falls back to the in-memory store when Redis is unreachable', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379';
    const Redis = getRedisMock();
    Redis.mockImplementationOnce(() => ({
      connect: jest.fn().mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:6379')),
      on: jest.fn(),
      disconnect: jest.fn(),
    }));

    const store = await createRateLimitStore();
    expect(store).toBeInstanceOf(InMemoryStore);
  });
});

describe('RATE_LIMIT_STORE token', () => {
  it('is a unique symbol for NestJS injection', () => {
    expect(typeof RATE_LIMIT_STORE).toBe('symbol');
  });
});
