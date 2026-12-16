import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { appointments, dentists, patients, services } from '@/db/schema';
import { audit } from '@/lib/audit';
import { requireStaff } from '@/lib/auth';
import { dashboardHref, type HrefOptions } from '@/lib/dashboard-schedule';
import { clinicDayOf, clinicInstant, tryParseDay } from '@/lib/time';

import { TodayView } from '@/components/dashboard/schedule-board';

/** Server Component hitting Drizzle directly — no HTTP hop (PLAN.md architecture). */
export default async function DashboardPage({ searchParams }: PageProps<'/dashboard'>) {
  const staff = await requireStaff();
  const now = new Date();
  const today = clinicDayOf(now);

  const params = await searchParams;
  const dateParam = typeof params.date === 'string' ? params.date : undefined;
  // `?date=` and `?dentist=` are hand-editable, so they are input, not trusted
  // values: a malformed or impossible day goes back to today's schedule instead
  // of a crash page, and a dentist filter that is not a uuid is simply ignored.
  const parsedDay = dateParam ? tryParseDay(dateParam) : null;
  if (dateParam && !parsedDay) redirect('/dashboard');
  const day = parsedDay ?? today;

  const dentistParam = typeof params.dentist === 'string' ? params.dentist : undefined;
  const dentistFilter = dentistParam && z.uuid().safeParse(dentistParam).success ? dentistParam : null;

  // The schedule shows patient names, which makes it a read of the patients
  // table — audited the same way the roster is.
  await audit(staff.id, 'read', 'patients', null);

  const dayStart = clinicInstant(day, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);

  const rows = await db
    .select({
      id: appointments.id,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
      patientId: patients.id,
      firstName: patients.firstName,
      lastName: patients.lastName,
      dentistId: dentists.id,
      dentist: dentists.displayName,
      dentistPhoto: dentists.photoUrl,
      service: services.name,
      isTeleconsult: services.isTeleconsult,
    })
    .from(appointments)
    .innerJoin(patients, eq(patients.id, appointments.patientId))
    .innerJoin(dentists, eq(dentists.id, appointments.dentistId))
    .innerJoin(services, eq(services.id, appointments.serviceId))
    .where(and(gte(appointments.startsAt, dayStart), lt(appointments.startsAt, dayEnd)))
    .orderBy(asc(appointments.startsAt), asc(dentists.displayName));

  // A filter for a dentist with nothing on this day would show an empty board
  // with no way to tell why; only honour one that appears in today's rows.
  const selectedDentistId =
    dentistFilter && rows.some((r) => r.dentistId === dentistFilter) ? dentistFilter : null;

  const hrefFor = (opts: HrefOptions) =>
    dashboardHref({ day, viewingExplicitDate: !!dateParam, selectedDentistId }, opts);

  return (
    <TodayView
      day={day}
      today={today}
      rows={rows}
      now={now}
      selectedDentistId={selectedDentistId}
      hrefFor={hrefFor}
    />
  );
}
