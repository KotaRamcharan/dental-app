'use server';

import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { appointments, patients, visitNotes } from '@/db/schema';
import { audit } from '@/lib/audit';
import { requireStaff } from '@/lib/auth';
import { visitNoteSchema } from '@/lib/validation';
import { z } from 'zod';

/** Post-op instructions. Patient-readable, so they land in the mobile visit history. */
export async function addVisitNote(_prev: unknown, formData: FormData) {
  const staff = await requireStaff();

  const parsed = visitNoteSchema.safeParse({
    appointmentId: formData.get('appointmentId'),
    body: formData.get('body'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid note' };
  }

  try {
    const [appointment] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, parsed.data.appointmentId));
    if (!appointment) return { error: 'Appointment not found' };

    await db.insert(visitNotes).values({
      appointmentId: appointment.id,
      body: parsed.data.body,
      createdBy: staff.id,
    });
    await audit(staff.id, 'create', 'visit_notes', appointment.id);

    revalidatePath(`/dashboard/patients/${appointment.patientId}`);
    return { ok: true as const };
  } catch (err) {
    // The error itself can carry bound query values (a note body); log the name only.
    console.error('addVisitNote failed', err instanceof Error ? err.name : err);
    return { error: 'Could not save the note. Please try again.' };
  }
}

/**
 * Marking a visit complete is what moves it into the patient's history.
 *
 * The page only offers the button for booked visits that have started, but a
 * server action is a public endpoint: a stale tab or a hand-made request gets
 * the same rules the button does.
 */
export async function completeAppointment(appointmentId: string) {
  const staff = await requireStaff();

  if (!z.uuid().safeParse(appointmentId).success) return { error: 'Appointment not found' };

  try {
    const [existing] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, appointmentId));
    if (!existing) return { error: 'Appointment not found' };
    if (existing.status !== 'booked') {
      return { error: `This appointment is already ${existing.status}.` };
    }
    // A future visit has not happened, and completing it would also push the
    // patient's lastVisitAt into the future.
    if (existing.startsAt.getTime() > Date.now()) {
      return { error: "This appointment hasn't started yet." };
    }

    // Guarded on status again so two staff clicking at once cannot both win.
    const [updated] = await db
      .update(appointments)
      .set({ status: 'completed' })
      .where(and(eq(appointments.id, appointmentId), eq(appointments.status, 'booked')))
      .returning();
    if (!updated) return { error: 'This appointment was just updated by someone else.' };

    // GREATEST: closing an older visit late must not move lastVisitAt backwards.
    await db
      .update(patients)
      .set({ lastVisitAt: sql`GREATEST(${patients.lastVisitAt}, ${updated.startsAt})` })
      .where(eq(patients.id, updated.patientId));
    await audit(staff.id, 'update', 'appointments', appointmentId);

    revalidatePath(`/dashboard/patients/${updated.patientId}`);
    revalidatePath('/dashboard');
    return { ok: true as const };
  } catch (err) {
    console.error('completeAppointment failed', err instanceof Error ? err.name : err);
    return { error: 'Something went wrong. Please try again.' };
  }
}
