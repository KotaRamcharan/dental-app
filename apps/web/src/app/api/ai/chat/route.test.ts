import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The gates on what leaves our boundary (no key, no approval) used to run AFTER
 * the user's message was saved, so each refused request left an orphaned turn in
 * the thread. They now run first — but the emergency card must stay exempt,
 * because it has to work exactly when the model cannot.
 */

const insert = vi.fn();
const getOrCreateConversation = vi.fn(async () => ({ id: 'conv-1' }));

vi.mock('@sentry/nextjs', () => ({
  setUser: vi.fn(),
  setConversationId: vi.fn(),
  captureException: vi.fn(),
  instrumentOpenAiClient: (c: unknown) => c,
}));
vi.mock('@/lib/auth', () => ({ requireAuth: async () => ({ id: 'user-1' }) }));
vi.mock('@/lib/ai-thread', () => ({ getOrCreateConversation }));
vi.mock('@/lib/imagekit', () => ({ imagekit: vi.fn(), photoFolder: vi.fn(), signedPhoto: vi.fn() }));
vi.mock('@/db', () => ({
  db: {
    insert: (...a: unknown[]) => {
      insert(...a);
      return { values: () => ({ returning: async () => [{ id: 'msg-1' }] }) };
    },
  },
}));

const post = (message: string) =>
  new Request('http://x/api/ai/chat', { method: 'POST', body: JSON.stringify({ message }) });

async function call(message: string) {
  const { POST } = await import('./route');
  return POST(post(message));
}

describe('POST /api/ai/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('refuses before storing anything when the assistant is not configured', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    const res = await call('how often should I floss?');

    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('ai_unconfigured');
    expect(getOrCreateConversation).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuses before storing anything when external transmission is not approved', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    vi.stubEnv('OPENAI_TRANSMISSION_APPROVED', 'false');
    const res = await call('how often should I floss?');

    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('ai_transmission_blocked');
    expect(insert).not.toHaveBeenCalled();
  });

  it('still answers an emergency with no key and no approval', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    vi.stubEnv('OPENAI_TRANSMISSION_APPROVED', 'false');
    const res = await call('my tooth got knocked out, what do I do');

    expect(res.status).toBe(200);
    expect((await res.json()).emergency).toBe(true);
    // The user's message and the fixed reply are both stored.
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it('answers a malformed body with a 400', async () => {
    const { POST } = await import('./route');
    const res = await POST(new Request('http://x', { method: 'POST', body: '{oops' }));
    expect(res.status).toBe(400);
  });
});
