import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { op: string; args: unknown }[] = [];
const eqCalls: unknown[][] = [];
let andCalled = 0;

// Drizzle's SQL objects are circular and opaque; record what the route asked for
// instead of trying to inspect the built clause.
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>();
  return {
    ...actual,
    eq: (...a: unknown[]) => (eqCalls.push(a), actual.eq(...(a as Parameters<typeof actual.eq>))),
    and: (...a: unknown[]) => (andCalled++, actual.and(...(a as Parameters<typeof actual.and>))),
  };
});

vi.mock('@/lib/auth', () => ({ requireAuth: async () => ({ id: 'user-1' }) }));
vi.mock('@/db', () => ({
  db: {
    insert: () => ({
      values: (v: unknown) => ({
        onConflictDoUpdate: (c: unknown) => (calls.push({ op: 'upsert', args: { v, c } }), Promise.resolve()),
      }),
    }),
    delete: () => ({ where: (w: unknown) => (calls.push({ op: 'delete', args: w }), Promise.resolve()) }),
  },
}));

const send = async (method: 'POST' | 'DELETE', body: unknown) => {
  const mod = await import('./route');
  return mod[method](new Request('http://x/api/push-token', { method, body: JSON.stringify(body) }));
};

describe('/api/push-token', () => {
  // The first import pulls in Drizzle and the schema, which can outlast the 5s default.
  beforeAll(async () => {
    await import('./route');
  }, 30_000);

  beforeEach(() => {
    calls.length = 0;
    eqCalls.length = 0;
    andCalled = 0;
  });

  it.each(['ExponentPushToken[abc123_-XYZ]', 'ExpoPushToken[abc123]'])('registers %s', async (token) => {
    expect((await send('POST', { token })).status).toBe(200);
    expect(calls).toHaveLength(1);
  });

  it.each([
    ['not a token at all', 'hello'],
    ['an FCM-style token', 'fGx3:APA91bH...'],
    ['empty brackets', 'ExponentPushToken[]'],
    ['whitespace inside', 'ExponentPushToken[a b]'],
    ['trailing junk', 'ExponentPushToken[abc]; DROP TABLE users'],
    ['an enormous value', 'ExponentPushToken[' + 'a'.repeat(300) + ']'],
  ])('rejects %s with a 400 and stores nothing', async (_l, token) => {
    expect((await send('POST', { token })).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('re-points an existing token to the signed-in user instead of duplicating it', async () => {
    await send('POST', { token: 'ExponentPushToken[abc]' });
    const { v, c } = calls[0].args as { v: { userId: string }; c: { set: { userId: string } } };
    expect(v.userId).toBe('user-1');
    expect(c.set.userId).toBe('user-1'); // the device signed in as someone else: the token moves
  });

  it('only deletes a token that belongs to the caller', async () => {
    await send('DELETE', { token: 'ExponentPushToken[abc]' });
    // Two conditions joined with AND — the token AND the owner — never the token alone,
    // or any signed-in user could unregister anyone's device.
    expect(andCalled).toBe(1);
    const values = eqCalls.map((c) => c[1]);
    expect(values).toContain('ExponentPushToken[abc]');
    expect(values).toContain('user-1');
  });

  it('answers malformed JSON with a 400', async () => {
    const { POST } = await import('./route');
    expect((await POST(new Request('http://x', { method: 'POST', body: '{' }))).status).toBe(400);
  });
});
