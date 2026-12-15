import { createHash, timingSafeEqual } from 'node:crypto';

import { ApiError, json, route, unavailable } from '@/lib/http';
import { runReminders, sendExpoPush } from '@/lib/reminders';
import { drizzleReminderStore } from '@/lib/reminders-store';

/**
 * Called by Vercel Cron every 15 minutes (vercel.json). Vercel sends
 * `Authorization: Bearer $CRON_SECRET` when that env var is set, and this
 * route is otherwise a public URL — so it fails CLOSED: with no secret
 * configured it refuses everyone rather than running for anyone.
 *
 * No Clerk session is involved (there is no user), which is why this does not
 * call `requireAuth()`.
 */
function authorized(req: Request, secret: string): boolean {
  const given = req.headers.get('authorization') ?? '';
  // Hash both sides so the comparison is constant-time AND length-independent.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}

export const GET = route(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw unavailable('Reminders are not configured', 'cron_unconfigured');
  if (!authorized(req, secret)) throw new ApiError(401, 'Unauthorized');

  const summary = await runReminders(drizzleReminderStore, (messages) =>
    sendExpoPush(messages, { accessToken: process.env.EXPO_ACCESS_TOKEN })
  );

  // Counts only — never ids, tokens or times.
  return json(summary);
});
