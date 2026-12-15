import { and, asc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { dentistServices, dentists } from '@/db/schema';
import { requireAuth } from '@/lib/auth';
import { badRequest, json, route } from '@/lib/http';
import { z } from 'zod';

/** Everything a patient may see. `dentists.userId` is an internal account id and stays server-side. */
const publicColumns = {
  id: dentists.id,
  displayName: dentists.displayName,
  title: dentists.title,
  specialty: dentists.specialty,
  bio: dentists.bio,
  photoUrl: dentists.photoUrl,
  isActive: dentists.isActive,
};

/** `?serviceId=` narrows to the dentists who actually offer that service. */
export const GET = route(async (req: Request) => {
  await requireAuth();
  const serviceId = new URL(req.url).searchParams.get('serviceId');

  if (!serviceId) {
    const rows = await db
      .select(publicColumns)
      .from(dentists)
      .where(eq(dentists.isActive, true))
      .orderBy(asc(dentists.displayName));
    return json({ dentists: rows });
  }

  // A malformed id would otherwise reach Postgres as an invalid uuid and be a 500.
  if (!z.uuid().safeParse(serviceId).success) throw badRequest('serviceId must be a UUID');

  const rows = await db
    .select(publicColumns)
    .from(dentists)
    .innerJoin(dentistServices, eq(dentistServices.dentistId, dentists.id))
    .where(and(eq(dentists.isActive, true), eq(dentistServices.serviceId, serviceId)))
    .orderBy(asc(dentists.displayName));

  return json({ dentists: rows });
});
