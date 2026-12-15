import { describe, expect, it, vi } from 'vitest';

import {
  planReminders,
  reminderMessage,
  runReminders,
  sendExpoPush,
  type PushMessage,
  type PushOutcome,
  type ReminderCandidate,
  type ReminderKind,
  type ReminderStore,
} from './reminders';

const H = 3_600_000;
// Noon UTC on a winter day: 7 AM in the default America/New_York clinic.
const NOW = new Date('2026-12-14T12:00:00Z');
const at = (hoursFromNow: number) => new Date(NOW.getTime() + hoursFromNow * H);

function appt(over: Partial<ReminderCandidate> & { in: number; bookedAhead?: number }): ReminderCandidate {
  const startsAt = at(over.in);
  return {
    id: over.id ?? 'a1',
    accountUserId: over.accountUserId ?? 'u1',
    startsAt,
    createdAt: new Date(startsAt.getTime() - (over.bookedAhead ?? 72) * H),
    reminder24hSentAt: over.reminder24hSentAt ?? null,
    reminder1hSentAt: over.reminder1hSentAt ?? null,
  };
}

describe('planReminders', () => {
  it('sends the 24h reminder inside the day, for a visit booked well ahead', () => {
    expect(planReminders([appt({ in: 23 })], NOW).map((p) => p.kind)).toEqual(['24h']);
  });

  it('sends the 1h reminder inside the hour — and only that, not both', () => {
    expect(planReminders([appt({ in: 0.75 })], NOW).map((p) => p.kind)).toEqual(['1h']);
  });

  it('does nothing yet for a visit more than 24 hours out', () => {
    expect(planReminders([appt({ in: 25 })], NOW)).toEqual([]);
  });

  it('ignores a visit that has already started', () => {
    expect(planReminders([appt({ in: -0.1 })], NOW)).toEqual([]);
  });

  it('never sends the same kind twice', () => {
    const sent = new Date();
    expect(planReminders([appt({ in: 23, reminder24hSentAt: sent })], NOW)).toEqual([]);
    expect(planReminders([appt({ in: 0.5, reminder1hSentAt: sent })], NOW)).toEqual([]);
  });

  it('still sends the 1h reminder after the 24h one went out', () => {
    const c = appt({ in: 0.5, reminder24hSentAt: new Date() });
    expect(planReminders([c], NOW).map((p) => p.kind)).toEqual(['1h']);
  });

  it('skips the 24h reminder for a visit booked inside the 24h horizon', () => {
    expect(planReminders([appt({ in: 10, bookedAhead: 12 })], NOW)).toEqual([]);
  });

  it('skips the 1h reminder for a visit booked under two hours ahead', () => {
    expect(planReminders([appt({ in: 0.4, bookedAhead: 1 })], NOW)).toEqual([]);
  });
});

describe('reminderMessage', () => {
  it('names a time and nothing else — no procedure, dentist or patient', () => {
    const { title, body } = reminderMessage('24h', at(20), NOW);
    const text = `${title} ${body}`.toLowerCase();
    for (const leak of ['dr.', 'dentist', 'cleaning', 'root canal', 'checkup', 'pain']) {
      expect(text).not.toContain(leak);
    }
  });

  it('says tomorrow when the visit is on the next clinic-local day', () => {
    // 9 PM ET tomorrow is still "tomorrow" from 7 AM today.
    expect(reminderMessage('24h', at(21.5), NOW).body).toMatch(/tomorrow at \d{1,2}:\d{2} (AM|PM)\./);
  });

  it('says today when the visit is later the same clinic-local day', () => {
    expect(reminderMessage('24h', at(5), NOW).body).toMatch(/today at/);
  });

  it('writes 2:00 PM, not 02:00 PM', () => {
    // 7 PM UTC = 2 PM ET.
    expect(reminderMessage('24h', new Date('2026-12-14T19:00:00Z'), NOW).body).toContain('2:00 PM');
  });
});

describe('sendExpoPush', () => {
  const msgs = (n: number): PushMessage[] =>
    Array.from({ length: n }, (_, i) => ({
      to: `ExponentPushToken[t${i}]`, title: 't', body: 'b', sound: 'default' as const,
      data: { type: 'reminder' as const, appointmentId: `a${i}` },
    }));
  const reply = (body: unknown, ok = true) =>
    (async () => ({ ok, status: ok ? 200 : 503, json: async () => body })) as unknown as typeof fetch;

  it('maps tickets to outcomes in order, recognising a dead token', async () => {
    const out = await sendExpoPush(msgs(3), {
      fetchImpl: reply({
        data: [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }],
      }),
    });
    expect(out).toEqual<PushOutcome[]>(['ok', 'dead', 'error']);
  });

  it('batches at 100 per request', async () => {
    const f = vi.fn(async (_u: unknown, init: { body: string }) => ({
      ok: true, status: 200,
      json: async () => ({ data: JSON.parse(init.body).map(() => ({ status: 'ok' })) }),
    }));
    const out = await sendExpoPush(msgs(250), { fetchImpl: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(3);
    expect(out).toHaveLength(250);
  });

  it('never throws: an Expo outage is reported as errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await sendExpoPush(msgs(2), { fetchImpl: reply({}, false) })).toEqual(['error', 'error']);
    const boom = (async () => { throw new Error('ECONNRESET'); }) as unknown as typeof fetch;
    expect(await sendExpoPush(msgs(2), { fetchImpl: boom })).toEqual(['error', 'error']);
  });

  it('rejects a response that does not line up with what was sent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await sendExpoPush(msgs(2), { fetchImpl: reply({ data: [{ status: 'ok' }] }) })).toEqual(['error', 'error']);
  });

  it('sends the access token only when there is one', async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ data: [{ status: 'ok' }] }) }));
    await sendExpoPush(msgs(1), { fetchImpl: f as unknown as typeof fetch, accessToken: 'secret' });
    expect((f.mock.calls[0] as unknown as [string, { headers: Record<string, string> }])[1].headers.Authorization).toBe('Bearer secret');
    await sendExpoPush(msgs(1), { fetchImpl: f as unknown as typeof fetch });
    expect((f.mock.calls[1] as unknown as [string, { headers: Record<string, string> }])[1].headers).not.toHaveProperty('Authorization');
  });
});

/** An in-memory store whose `claim` has the same "only where still null" contract as the SQL. */
function memoryStore(appts: ReminderCandidate[], tokens: { userId: string; token: string }[]) {
  const state = { appts: appts.map((a) => ({ ...a })), tokens: [...tokens] };
  const col = (k: ReminderKind) => (k === '24h' ? 'reminder24hSentAt' : 'reminder1hSentAt') as 'reminder24hSentAt';
  const store: ReminderStore = {
    candidates: async () => state.appts,
    tokensFor: async (ids) => state.tokens.filter((t) => ids.includes(t.userId)),
    claim: async (kind, ids, when) => {
      const taken: string[] = [];
      for (const a of state.appts) {
        if (ids.includes(a.id) && a[col(kind)] === null) { a[col(kind)] = when; taken.push(a.id); }
      }
      return taken;
    },
    release: async (kind, ids) => { for (const a of state.appts) if (ids.includes(a.id)) a[col(kind)] = null; },
    removeTokens: async (dead) => { state.tokens = state.tokens.filter((t) => !dead.includes(t.token)); },
  };
  return { store, state };
}

const allOk = async (m: PushMessage[]): Promise<PushOutcome[]> => m.map(() => 'ok');

describe('runReminders', () => {
  it('sends once and stamps the appointment, so the next run does nothing', async () => {
    const { store, state } = memoryStore([appt({ in: 23 })], [{ userId: 'u1', token: 'ExponentPushToken[x]' }]);
    const send = vi.fn(allOk);

    expect(await runReminders(store, send, NOW)).toMatchObject({ planned: 1, claimed: 1, sent: 1 });
    expect(state.appts[0].reminder24hSentAt).not.toBeNull();

    expect(await runReminders(store, send, NOW)).toMatchObject({ planned: 0, sent: 0 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('two overlapping runs cannot both send the same reminder', async () => {
    const { store } = memoryStore([appt({ in: 23 })], [{ userId: 'u1', token: 'ExponentPushToken[x]' }]);
    const send = vi.fn(allOk);
    const [a, b] = await Promise.all([runReminders(store, send, NOW), runReminders(store, send, NOW)]);
    expect(a.sent + b.sent).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('leaves an account with no device unstamped, so a later sign-in can still be reminded', async () => {
    const { store, state } = memoryStore([appt({ in: 23 })], []);
    const send = vi.fn(allOk);
    expect(await runReminders(store, send, NOW)).toMatchObject({ planned: 1, claimed: 0, sent: 0 });
    expect(state.appts[0].reminder24hSentAt).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends to every device on the account, as one reminder', async () => {
    const { store } = memoryStore([appt({ in: 23 })], [
      { userId: 'u1', token: 'ExponentPushToken[phone]' },
      { userId: 'u1', token: 'ExponentPushToken[tablet]' },
    ]);
    const send = vi.fn(allOk);
    const summary = await runReminders(store, send, NOW);
    expect(send.mock.calls[0][0].map((m) => m.to)).toEqual(['ExponentPushToken[phone]', 'ExponentPushToken[tablet]']);
    expect(summary.sent).toBe(1);
  });

  it('gives the claim back when delivery failed everywhere, so the next run retries', async () => {
    const { store, state } = memoryStore([appt({ in: 23 })], [{ userId: 'u1', token: 'ExponentPushToken[x]' }]);
    const summary = await runReminders(store, async (m) => m.map(() => 'error' as const), NOW);
    expect(summary).toMatchObject({ sent: 0, retryLater: 1 });
    expect(state.appts[0].reminder24hSentAt).toBeNull();
  });

  it('counts a reminder as sent if any one device got it', async () => {
    const { store, state } = memoryStore([appt({ in: 23 })], [
      { userId: 'u1', token: 'ExponentPushToken[a]' },
      { userId: 'u1', token: 'ExponentPushToken[b]' },
    ]);
    const summary = await runReminders(store, async () => ['ok', 'error'], NOW);
    expect(summary).toMatchObject({ sent: 1, retryLater: 0 });
    expect(state.appts[0].reminder24hSentAt).not.toBeNull();
  });

  it('deletes a dead token and does not retry what has nowhere to go', async () => {
    const { store, state } = memoryStore([appt({ in: 23 })], [{ userId: 'u1', token: 'ExponentPushToken[gone]' }]);
    const summary = await runReminders(store, async (m) => m.map(() => 'dead' as const), NOW);
    expect(summary).toMatchObject({ sent: 0, retryLater: 0, removedTokens: 1 });
    expect(state.tokens).toEqual([]);
    expect(state.appts[0].reminder24hSentAt).not.toBeNull();
  });
});
