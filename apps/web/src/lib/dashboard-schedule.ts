import type { CalendarDay } from './time';

export type HrefOptions = { shiftDays?: number; dentistId?: string | null; today?: boolean };

/**
 * Builds the `/dashboard` URL for the day board's links.
 *
 *  - Moving a day keeps the dentist filter.
 *  - Choosing or clearing a dentist keeps the day.
 *  - "Today" drops `date` entirely, so the bookmarkable URL for today is `/dashboard`.
 */
export function dashboardHref(
  view: { day: CalendarDay; viewingExplicitDate: boolean; selectedDentistId: string | null },
  opts: HrefOptions
): string {
  const target = new Date(Date.UTC(view.day.year, view.day.month - 1, view.day.day));
  target.setUTCDate(target.getUTCDate() + (opts.shiftDays ?? 0));

  const q = new URLSearchParams();
  if (!opts.today && (opts.shiftDays || view.viewingExplicitDate)) {
    q.set('date', target.toISOString().slice(0, 10));
  }
  const dentistId = 'dentistId' in opts ? opts.dentistId : view.selectedDentistId;
  if (dentistId) q.set('dentist', dentistId);

  const qs = q.toString();
  return qs ? `/dashboard?${qs}` : '/dashboard';
}

/**
 * Where an appointment is in its day, from its status and the clock. Pure, so
 * the boundaries (the instant a visit starts, the instant it should have ended)
 * can be tested rather than eyeballed.
 */
export type Phase = 'done' | 'cancelled' | 'no_show' | 'live' | 'overdue' | 'upcoming';

export function phaseOf(
  r: { status: string; startsAt: Date; endsAt: Date },
  now: Date
): Phase {
  if (r.status === 'completed') return 'done';
  if (r.status === 'cancelled') return 'cancelled';
  if (r.status === 'no_show') return 'no_show';
  // Everything else is still `booked`.
  if (r.startsAt > now) return 'upcoming';
  // Started. At or past its end and still not closed means staff forgot to mark it.
  return r.endsAt > now ? 'live' : 'overdue';
}

const MIN = 60_000;

/** "in 25 min", "12 min ago", "in 3 h 18 min", "now". */
export function relative(from: Date, now: Date): string {
  const mins = Math.round((from.getTime() - now.getTime()) / MIN);
  const abs = Math.abs(mins);
  if (abs < 1) return 'now';
  const span =
    abs < 60 ? `${abs} min` : `${Math.floor(abs / 60)} h${abs % 60 ? ` ${abs % 60} min` : ''}`;
  return mins > 0 ? `in ${span}` : `${span} ago`;
}
