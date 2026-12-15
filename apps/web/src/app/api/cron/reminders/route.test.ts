import { beforeEach, describe, expect, it, vi } from 'vitest';

const runReminders = vi.fn(async () => ({ planned: 2, claimed: 2, sent: 2, retryLater: 0, removedTokens: 0 }));

vi.mock('@/lib/reminders', () => ({ runReminders, sendExpoPush: vi.fn() }));
vi.mock('@/lib/reminders-store', () => ({ drizzleReminderStore: {} }));

const call = async (headers: Record<string, string> = {}) => {
  const { GET } = await import('./route');
  return GET(new Request('http://x/api/cron/reminders', { headers }));
};

/**
 * This URL is public. The only thing between the internet and "send a push to
 * every patient with an appointment" is the shared secret, so it must fail
 * closed in every way it can be wrong.
 */
describe('GET /api/cron/reminders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('refuses everyone when CRON_SECRET is not set, rather than running for anyone', async () => {
    vi.stubEnv('CRON_SECRET', '');
    const attempts: Record<string, string>[] = [{}, { authorization: 'Bearer ' }, { authorization: 'Bearer undefined' }];
    for (const headers of attempts) {
      const res = await call(headers);
      expect(res.status).toBe(503);
    }
    expect(runReminders).not.toHaveBeenCalled();
  });

  it.each<[string, Record<string, string>]>([
    ['no header', {}],
    ['a wrong secret', { authorization: 'Bearer nope' }],
    ['the secret without the Bearer scheme', { authorization: 's3cret' }],
    ['a longer value with the right prefix', { authorization: 'Bearer s3cret-and-more' }],
  ])('returns 401 for %s', async (_l, headers) => {
    vi.stubEnv('CRON_SECRET', 's3cret');
    const res = await call(headers);
    expect(res.status).toBe(401);
    expect(runReminders).not.toHaveBeenCalled();
  });

  it('runs for the right secret and returns counts only', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret');
    const res = await call({ authorization: 'Bearer s3cret' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ planned: 2, claimed: 2, sent: 2, retryLater: 0, removedTokens: 0 });
    expect(runReminders).toHaveBeenCalledTimes(1);
  });
});
