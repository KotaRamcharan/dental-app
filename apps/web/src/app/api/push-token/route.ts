import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { pushTokens } from '@/db/schema';
import { requireAuth } from '@/lib/auth';
import { json, readJson, route } from '@/lib/http';

/** What Expo hands the app: `ExponentPushToken[...]` (or the newer `ExpoPushToken[...]`). */
const pushTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .max(200)
    .regex(/^Expo(nent)?PushToken\[[^\]\s]+\]$/, 'Not an Expo push token'),
});

/**
 * Register or refresh this device. Called on sign-in and whenever the token
 * changes. Upserting on the token (not the user) is deliberate: if someone else
 * signs in on this phone, the token must move to them, or the previous account's
 * reminders would keep arriving on a device it no longer holds.
 */
export const POST = route(async (req: Request) => {
  const user = await requireAuth();
  const { token } = pushTokenSchema.parse(await readJson(req));

  await db
    .insert(pushTokens)
    .values({ userId: user.id, expoPushToken: token })
    .onConflictDoUpdate({
      target: pushTokens.expoPushToken,
      set: { userId: user.id, updatedAt: new Date() },
    });

  return json({ ok: true });
});

/** Called on sign-out, so a signed-out phone stops receiving this account's reminders. */
export const DELETE = route(async (req: Request) => {
  const user = await requireAuth();
  const { token } = pushTokenSchema.parse(await readJson(req));

  // Scoped to the caller: one account cannot unregister another's device.
  await db
    .delete(pushTokens)
    .where(and(eq(pushTokens.expoPushToken, token), eq(pushTokens.userId, user.id)));
  return json({ ok: true });
});
