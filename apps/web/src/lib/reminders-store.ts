import { and, eq, gt, inArray, isNull, lte, or } from 'drizzle-orm';

import { db } from '@/db';
import { appointments, patients, pushTokens } from '@/db/schema';

import type { ReminderKind, ReminderStore } from './reminders';

const sentColumn = (kind: ReminderKind) =>
  kind === '24h' ? appointments.reminder24hSentAt : appointments.reminder1hSentAt;
const sentKey = (kind: ReminderKind) =>
  kind === '24h' ? ('reminder24hSentAt' as const) : ('reminder1hSentAt' as const);

/** The real store, over Drizzle. The rules themselves live in `reminders.ts`. */
export const drizzleReminderStore: ReminderStore = {
  async candidates(now, until) {
    return db
      .select({
        id: appointments.id,
        accountUserId: patients.accountUserId,
        startsAt: appointments.startsAt,
        createdAt: appointments.createdAt,
        reminder24hSentAt: appointments.reminder24hSentAt,
        reminder1hSentAt: appointments.reminder1hSentAt,
      })
      .from(appointments)
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .where(
        and(
          eq(appointments.status, 'booked'),
          gt(appointments.startsAt, now),
          lte(appointments.startsAt, until),
          or(isNull(appointments.reminder24hSentAt), isNull(appointments.reminder1hSentAt))
        )
      );
  },

  async tokensFor(userIds) {
    if (userIds.length === 0) return [];
    const rows = await db
      .select({ userId: pushTokens.userId, token: pushTokens.expoPushToken })
      .from(pushTokens)
      .where(inArray(pushTokens.userId, userIds));
    return rows;
  },

  async claim(kind, ids, at) {
    if (ids.length === 0) return [];
    // `IS NULL` in the WHERE is what makes this safe under overlapping runs:
    // the second run's UPDATE matches nothing for a row the first already took.
    const rows = await db
      .update(appointments)
      .set({ [sentKey(kind)]: at })
      .where(
        and(
          inArray(appointments.id, ids),
          eq(appointments.status, 'booked'),
          isNull(sentColumn(kind))
        )
      )
      .returning({ id: appointments.id });
    return rows.map((r) => r.id);
  },

  async release(kind, ids) {
    if (ids.length === 0) return;
    await db
      .update(appointments)
      .set({ [sentKey(kind)]: null })
      .where(inArray(appointments.id, ids));
  },

  async removeTokens(tokens) {
    if (tokens.length === 0) return;
    await db.delete(pushTokens).where(inArray(pushTokens.expoPushToken, tokens));
  },
};
