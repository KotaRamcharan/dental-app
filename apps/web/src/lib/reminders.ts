import { clinicDayOf, formatClinicTime } from './time';

/**
 * Appointment reminders (PLAN.md Phase 11, A8): a push 24 hours ahead and one
 * about an hour ahead, driven by a cron every 15 minutes.
 *
 * Split in three so the rules can be tested without a database or a network:
 *   - `planReminders`   which appointments are due for which reminder (pure)
 *   - `reminderMessage` the words (pure — and generic, see below)
 *   - `runReminders`    claims, sends, retries; the store and sender are injected
 *
 * Message bodies are generic on purpose (PLAN.md privacy rules): a push crosses
 * Expo's servers and then sits on a lock screen, so it carries a time and
 * nothing else — no procedure, no dentist, no patient name.
 */

export type ReminderKind = '24h' | '1h';

const HOUR = 3_600_000;

export type ReminderCandidate = {
  id: string;
  /** Who gets the push — the account holder, even when the patient is a dependent. */
  accountUserId: string;
  startsAt: Date;
  createdAt: Date;
  reminder24hSentAt: Date | null;
  reminder1hSentAt: Date | null;
};

export type PlannedReminder = { candidate: ReminderCandidate; kind: ReminderKind };

/**
 * Decides which reminder, if any, an appointment is due for right now.
 *
 *  - Within the hour: the 1h reminder, and only that. An appointment that is
 *    already inside the hour never gets a "24h" reminder as well. (Skipped when
 *    it was booked under two hours ahead.)
 *  - Within 24 hours: the 24h reminder — but only if it was booked at least 24
 *    hours ahead. Someone who booked it this morning for this evening does not
 *    need to be told about it.
 *  - Each kind is sent at most once (the `*SentAt` columns).
 *
 * Because the cron runs every 15 minutes, "within the hour" means the push lands
 * 45–60 minutes before the start; exact timing is a Trigger.dev job (PLAN.md A8).
 */
export function planReminders(candidates: ReminderCandidate[], now: Date): PlannedReminder[] {
  const planned: PlannedReminder[] = [];

  for (const c of candidates) {
    const until = c.startsAt.getTime() - now.getTime();
    if (until <= 0) continue; // already started: a reminder is just noise

    if (until <= HOUR) {
      // Not for a visit booked less than two hours ahead: the patient did that
      // moments ago and is not about to forget it.
      const bookedAheadMs = c.startsAt.getTime() - c.createdAt.getTime();
      if (!c.reminder1hSentAt && bookedAheadMs >= 2 * HOUR) {
        planned.push({ candidate: c, kind: '1h' });
      }
    } else if (until <= 24 * HOUR) {
      const bookedAheadMs = c.startsAt.getTime() - c.createdAt.getTime();
      if (!c.reminder24hSentAt && bookedAheadMs >= 24 * HOUR) {
        planned.push({ candidate: c, kind: '24h' });
      }
    }
  }

  return planned;
}

export type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  data: { type: 'reminder'; appointmentId: string };
};

/** "02:00 PM" → "2:00 PM". `formatClinicTime` pads the hour. */
const clock = (d: Date) => formatClinicTime(d).replace(/^0/, '');

export function reminderMessage(kind: ReminderKind, startsAt: Date, now: Date) {
  const time = clock(startsAt);

  if (kind === '1h') {
    return { title: 'Appointment reminder', body: `Your appointment is coming up at ${time}.` };
  }

  // Clinic-local calendar days, not 24-hour arithmetic: an 8 AM visit checked at
  // 9 PM is "tomorrow" and a 9 PM visit checked at 8 AM is "today".
  const a = clinicDayOf(startsAt);
  const b = clinicDayOf(now);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  return {
    title: 'Appointment reminder',
    body: `You have an appointment ${sameDay ? 'today' : 'tomorrow'} at ${time}.`,
  };
}

// ---------------------------------------------------------------------------
// Expo push delivery
// ---------------------------------------------------------------------------

/** One outcome per message, in the order they were sent. */
export type PushOutcome = 'ok' | 'dead' | 'error';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH = 100; // the API's limit per request

type ExpoTicket = { status: 'ok' } | { status: 'error'; details?: { error?: string } };

/**
 * Sends through Expo's push service. Never throws: the cron has to finish its
 * bookkeeping even when Expo is down, so a failed batch is reported as `error`
 * for each of its messages and the caller decides what to retry.
 *
 * `dead` is Expo saying the token's app was uninstalled or the token revoked —
 * a permanent condition, so the caller deletes the token instead of retrying.
 */
export async function sendExpoPush(
  messages: PushMessage[],
  options: { accessToken?: string; fetchImpl?: typeof fetch } = {}
): Promise<PushOutcome[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const outcomes: PushOutcome[] = [];

  for (let i = 0; i < messages.length; i += EXPO_BATCH) {
    const batch = messages.slice(i, i + EXPO_BATCH);
    try {
      const res = await fetchImpl(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
        },
        body: JSON.stringify(batch),
      });
      if (!res.ok) throw new Error(`Expo push responded ${res.status}`);

      const { data } = (await res.json()) as { data?: ExpoTicket[] };
      if (!Array.isArray(data) || data.length !== batch.length) {
        throw new Error('Expo push returned an unexpected shape');
      }
      for (const ticket of data) {
        if (ticket.status === 'ok') outcomes.push('ok');
        else if (ticket.details?.error === 'DeviceNotRegistered') outcomes.push('dead');
        else outcomes.push('error');
      }
    } catch (err) {
      // The name only: nothing here is PHI, but there is no reason to log more.
      console.error('[reminders] push batch failed', err instanceof Error ? err.message : err);
      for (let n = 0; n < batch.length; n++) outcomes.push('error');
    }
  }

  return outcomes;
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

export interface ReminderStore {
  /** Booked appointments starting in (now, until] that still owe a reminder of some kind. */
  candidates(now: Date, until: Date): Promise<ReminderCandidate[]>;
  tokensFor(userIds: string[]): Promise<{ userId: string; token: string }[]>;
  /**
   * Stamps the `*SentAt` column for these appointments, but only where it is
   * still null, and returns the ids that were actually stamped. This is the
   * idempotency: two overlapping runs cannot both claim the same appointment.
   */
  claim(kind: ReminderKind, ids: string[], at: Date): Promise<string[]>;
  /** Un-stamps, so the next run retries. */
  release(kind: ReminderKind, ids: string[]): Promise<void>;
  removeTokens(tokens: string[]): Promise<void>;
}

export type RunSummary = {
  planned: number;
  claimed: number;
  sent: number;
  retryLater: number;
  removedTokens: number;
};

export async function runReminders(
  store: ReminderStore,
  send: (messages: PushMessage[]) => Promise<PushOutcome[]>,
  now: Date = new Date()
): Promise<RunSummary> {
  const summary: RunSummary = { planned: 0, claimed: 0, sent: 0, retryLater: 0, removedTokens: 0 };

  const candidates = await store.candidates(now, new Date(now.getTime() + 24 * HOUR));
  const planned = planReminders(candidates, now);
  summary.planned = planned.length;
  if (planned.length === 0) return summary;

  // An account with no registered device is left alone — NOT stamped — so a
  // reminder is still possible if they sign in on a phone before the visit.
  const tokens = await store.tokensFor([...new Set(planned.map((p) => p.candidate.accountUserId))]);
  const byUser = new Map<string, string[]>();
  for (const t of tokens) byUser.set(t.userId, [...(byUser.get(t.userId) ?? []), t.token]);
  const reachable = planned.filter((p) => byUser.has(p.candidate.accountUserId));

  for (const kind of ['24h', '1h'] as const) {
    const ofKind = reachable.filter((p) => p.kind === kind);
    if (ofKind.length === 0) continue;

    const claimedIds = new Set(
      await store.claim(kind, ofKind.map((p) => p.candidate.id), now)
    );
    const mine = ofKind.filter((p) => claimedIds.has(p.candidate.id));
    summary.claimed += mine.length;

    // Flatten to one message per (appointment, device), remembering which is which.
    const messages: PushMessage[] = [];
    const owners: string[] = [];
    for (const { candidate } of mine) {
      const { title, body } = reminderMessage(kind, candidate.startsAt, now);
      for (const to of byUser.get(candidate.accountUserId) ?? []) {
        messages.push({ to, title, body, sound: 'default', data: { type: 'reminder', appointmentId: candidate.id } });
        owners.push(candidate.id);
      }
    }
    if (messages.length === 0) continue;

    const outcomes = await send(messages);

    const perAppointment = new Map<string, PushOutcome[]>();
    const dead: string[] = [];
    outcomes.forEach((outcome, i) => {
      perAppointment.set(owners[i], [...(perAppointment.get(owners[i]) ?? []), outcome]);
      if (outcome === 'dead') dead.push(messages[i].to);
    });

    // Delivered to at least one device → done. Failed everywhere for a reason
    // that may pass (Expo down, a timeout) → give the claim back so the next
    // 15-minute run tries again. All-dead tokens are not retried: there is
    // nothing left to send to.
    const retry: string[] = [];
    for (const [id, results] of perAppointment) {
      if (results.includes('ok')) summary.sent++;
      else if (results.includes('error')) retry.push(id);
    }
    if (retry.length) {
      await store.release(kind, retry);
      summary.retryLater += retry.length;
    }
    if (dead.length) {
      await store.removeTokens([...new Set(dead)]);
      summary.removedTokens += new Set(dead).size;
    }
  }

  return summary;
}
