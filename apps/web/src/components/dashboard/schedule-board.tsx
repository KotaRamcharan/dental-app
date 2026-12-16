import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ToothIcon,
  VideoIcon,
} from '@/components/icons';
import { RefreshButton } from './schedule-refresh-button';
import { Avatar, StatusPill } from '@/components/ui';
import { phaseOf, relative, type Phase } from '@/lib/dashboard-schedule';
import { CLINIC_TZ, formatClinicDate, formatClinicTime, type CalendarDay, clinicInstant } from '@/lib/time';

/**
 * The staff "Today" board. Presentational only — the page does the querying and
 * the audit write; this takes plain data, so it can be rendered with fixtures.
 *
 * Time-dependent states (live, overdue, "Now") are worked out from `now`, which
 * the page passes in once per render rather than this component reading a clock.
 */

export type ScheduleRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  patientId: string;
  firstName: string;
  lastName: string;
  dentistId: string;
  dentist: string;
  dentistPhoto: string | null;
  service: string;
  isTeleconsult: boolean;
};

function greeting(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: CLINIC_TZ }).format(now)
  ) % 24;
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const sameDay = (a: CalendarDay, b: CalendarDay) =>
  a.year === b.year && a.month === b.month && a.day === b.day;

const delay = (i: number) => ({ '--i': Math.min(i, 14) }) as CSSProperties;

export function TodayView({
  day,
  today,
  rows,
  now,
  selectedDentistId,
  hrefFor,
}: {
  day: CalendarDay;
  /** The clinic's current calendar day, to know whether `day` is it. */
  today: CalendarDay;
  rows: ScheduleRow[];
  now: Date;
  selectedDentistId: string | null;
  /** Builds a /dashboard URL. Kept as a callback so the page owns URL shape. */
  hrefFor: (opts: { shiftDays?: number; dentistId?: string | null; today?: boolean }) => string;
}) {
  const isToday = sameDay(day, today);
  const visible = selectedDentistId ? rows.filter((r) => r.dentistId === selectedDentistId) : rows;
  const phases = new Map(visible.map((r) => [r.id, phaseOf(r, now)]));
  const phase = (r: ScheduleRow) => phases.get(r.id) as Phase;

  const active = visible.filter((r) => phase(r) !== 'cancelled');
  const done = active.filter((r) => phase(r) === 'done').length;
  const remaining = active.filter((r) => ['upcoming', 'live'].includes(phase(r))).length;
  const overdue = active.filter((r) => phase(r) === 'overdue').length;
  const video = active.filter((r) => r.isTeleconsult).length;

  const focus =
    visible.find((r) => phase(r) === 'live') ?? visible.find((r) => phase(r) === 'upcoming') ?? null;

  const selectedName = selectedDentistId
    ? rows.find((r) => r.dentistId === selectedDentistId)?.dentist
    : null;

  // The "Now" divider goes before the first not-yet-started row, but only when
  // something has already happened above it — otherwise it would just be a line
  // at the top of the list.
  const nowAt = isToday ? visible.findIndex((r) => r.startsAt > now) : -1;
  const showNow = nowAt > 0;

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------ header */}
      <header className="anim-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-[13px] font-medium text-aqua-ink">
            {isToday ? greeting(now) : 'Schedule'}
            {selectedName ? ` · ${selectedName}` : ''}
          </p>
          <h1 className="mt-0.5 text-[26px] leading-tight font-bold tracking-tight text-navy">
            {formatClinicDate(clinicInstant(day, 12, 0))}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Change day"
            className="flex items-center gap-0.5 rounded-full border border-hairline bg-white p-1 shadow-[0_2px_8px_rgba(7,90,146,0.06)]"
          >
            <Link
              href={hrefFor({ shiftDays: -1 })}
              aria-label="Previous day"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-powder hover:text-navy"
            >
              <ChevronLeftIcon width={16} height={16} />
            </Link>
            <Link
              href={hrefFor({ today: true })}
              aria-current={isToday ? 'date' : undefined}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                isToday ? 'bg-powder text-aqua-ink' : 'text-navy hover:bg-powder'
              }`}
            >
              Today
            </Link>
            <Link
              href={hrefFor({ shiftDays: 1 })}
              aria-label="Next day"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-powder hover:text-navy"
            >
              <ChevronRightIcon width={16} height={16} />
            </Link>
          </nav>
          <RefreshButton updatedLabel={formatClinicTime(now).replace(/^0/, '')} />
        </div>
      </header>

      {/* --------------------------------------------------------------- KPIs */}
      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={1} icon={<CalendarIcon width={20} height={20} />} label="Appointments" value={active.length}
          caption={overdue ? `${overdue} need closing` : visible.length > active.length ? `${visible.length - active.length} cancelled` : undefined} captionWarn={overdue > 0} />
        <Kpi i={2} icon={<CheckIcon width={20} height={20} />} label="Completed" value={done}
          bar={active.length ? done / active.length : 0} />
        <Kpi i={3} icon={<ClockIcon width={20} height={20} />} label="Still to see" value={remaining}
          caption={isToday ? 'from now' : undefined} />
        <Kpi i={4} icon={<VideoIcon width={20} height={20} />} label="Video visits" value={video} />
      </section>

      {/* ------------------------------------------------------- board + side */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_304px] lg:grid-rows-[auto_1fr]">
        {/* Schedule */}
        <section aria-label="Schedule" className="card anim-rise order-2 overflow-hidden lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1" style={delay(3)}>
          <header className="flex items-center justify-between border-b border-hairline px-5 py-3">
            <h2 className="text-[15px] font-semibold text-navy">Schedule</h2>
            <span className="text-[12px] text-muted tabular-nums">
              {visible.length} {visible.length === 1 ? 'visit' : 'visits'}
            </span>
          </header>

          {visible.length === 0 ? (
            <Quiet day={day} hrefFor={hrefFor} filtered={!!selectedName} />
          ) : (
            <ol className="relative px-3 py-2">
              {visible.map((r, i) => {
                const p = phase(r);
                return (
                  <li key={r.id}>
                    {showNow && i === nowAt ? <NowDivider now={now} /> : null}
                    <Row r={r} p={p} i={i} />
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* On a phone the order is: what is happening now, the schedule, the workload. */}
        <div className="order-1 lg:order-none lg:col-start-2 lg:row-start-1">
          <FocusCard r={focus} now={now} isToday={isToday} hasRows={visible.length > 0} />
        </div>
        <div className="order-3 lg:order-none lg:col-start-2 lg:row-start-2">
          <DentistLoad rows={rows} now={now} selectedId={selectedDentistId} hrefFor={hrefFor} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Kpi({
  i, icon, label, value, caption, captionWarn, bar,
}: {
  i: number; icon: ReactNode; label: string; value: number;
  caption?: string; captionWarn?: boolean; bar?: number;
}) {
  return (
    <div
      className="card anim-rise flex items-center gap-3 px-4 py-3 transition-transform duration-200 hover:-translate-y-0.5"
      style={delay(i)}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-powder text-aqua-ink">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[24px] leading-none font-bold text-navy tabular-nums">
          {/* The visible number is a CSS counter (animated); screen readers get the real one. */}
          <span className="sr-only">{value}</span>
          <span aria-hidden className="count-up" style={{ '--to': value, '--i': i } as CSSProperties} />
        </p>
        <p className="mt-1 truncate text-[12.5px] text-muted">{label}</p>
        {bar !== undefined ? (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-hairline" aria-hidden>
            <div
              className="anim-grow h-full rounded-full bg-success"
              style={{ width: `${Math.round(bar * 100)}%`, ...delay(i) }}
            />
          </div>
        ) : caption ? (
          <p className={`mt-0.5 truncate text-[11.5px] ${captionWarn ? 'font-medium text-amber-600' : 'text-muted/80'}`}>
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const RAIL: Record<Phase, string> = {
  done: 'bg-success',
  cancelled: 'bg-slate-300',
  no_show: 'bg-coral',
  live: 'bg-aqua live-dot',
  overdue: 'bg-amber-400',
  upcoming: 'bg-white ring-2 ring-aqua/60',
};

function Row({ r, p, i }: { r: ScheduleRow; p: Phase; i: number }) {
  const muted = p === 'cancelled' || p === 'no_show';
  const time = formatClinicTime(r.startsAt).replace(/^0/, '');
  const timeTone = muted ? 'text-muted line-through' : 'text-navy';
  return (
    <div
      className={`anim-rise group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-[14px] px-2 py-2.5 transition-colors sm:grid-cols-[68px_14px_minmax(0,1fr)_auto] ${
        p === 'live' ? 'bg-aqua/[0.07]' : 'hover:bg-powder/60'
      }`}
      style={delay(i + 3)}
    >
      {/* Wide screens: a time column and a rail dot. */}
      <time dateTime={r.startsAt.toISOString()} className={`hidden text-[13px] font-semibold tabular-nums sm:block ${timeTone}`}>
        {time}
      </time>
      <span aria-hidden className="hidden justify-center sm:flex">
        <span className={`h-2.5 w-2.5 rounded-full ${RAIL[p]}`} />
      </span>

      <Link href={`/dashboard/patients/${r.patientId}`} className="flex min-w-0 items-center gap-3">
        <Avatar src={null} name={`${r.firstName} ${r.lastName}`} size={34} />
        <span className="min-w-0">
          {/* Phones have no time column, so the time leads the row instead. */}
          <span className={`block text-[12px] font-semibold tabular-nums sm:hidden ${timeTone}`}>{time}</span>
          <span className={`block truncate text-[14px] font-semibold transition-colors group-hover:text-aqua-ink ${muted ? 'text-muted' : 'text-navy'}`}>
            {r.firstName} {r.lastName}
          </span>
          <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
            {r.isTeleconsult ? <VideoIcon width={13} height={13} className="shrink-0 text-[#2c82d6]" /> : null}
            <span className="truncate">{r.service}</span>
            <span aria-hidden className="hidden sm:inline">·</span>
            <span className="hidden truncate sm:inline">{r.dentist}</span>
          </span>
          <span className="block truncate text-[12px] text-muted/80 sm:hidden">{r.dentist}</span>
        </span>
      </Link>

      <PhasePill r={r} p={p} />
    </div>
  );
}

function PhasePill({ r, p }: { r: ScheduleRow; p: Phase }) {
  if (p === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-aqua/45 bg-aqua/15 px-3 py-1 text-[12px] font-semibold text-aqua-ink">
        In progress
      </span>
    );
  }
  if (p === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[12px] font-medium text-amber-700">
        <AlertIcon width={13} height={13} />
        Needs closing
      </span>
    );
  }
  return <StatusPill status={r.isTeleconsult && r.status === 'booked' ? 'video' : r.status} />;
}

function NowDivider({ now }: { now: Date }) {
  return (
    <div className="anim-pop my-1 flex items-center gap-2 px-2" role="separator" aria-label="Current time">
      <span className="rounded-full bg-aqua-ink px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white tabular-nums">
        NOW · {formatClinicTime(now).replace(/^0/, '')}
      </span>
      <span className="h-px flex-1 bg-gradient-to-r from-aqua-ink/60 to-transparent" />
    </div>
  );
}

function FocusCard({ r, now, isToday, hasRows }: { r: ScheduleRow | null; now: Date; isToday: boolean; hasRows: boolean }) {
  const live = r ? r.startsAt <= now : false;
  return (
    <section aria-label={live ? 'In progress' : 'Up next'} className="card card-floating anim-rise overflow-hidden" style={delay(2)}>
      <div className="bg-gradient-to-br from-powder via-white to-white px-5 pt-4 pb-5">
        <p className="flex items-center gap-2 text-[12px] font-semibold tracking-wide text-aqua-ink uppercase">
          {live ? <span aria-hidden className="live-dot h-2 w-2 rounded-full bg-aqua" /> : null}
          {live ? 'In progress' : 'Up next'}
        </p>

        {r ? (
          <>
            <p className="mt-2 text-[28px] leading-none font-bold text-navy tabular-nums">
              {formatClinicTime(r.startsAt).replace(/^0/, '')}
            </p>
            {isToday ? (
              <p className="mt-1 text-[13px] text-muted">
                {live ? `Started ${relative(r.startsAt, now)}` : `Starts ${relative(r.startsAt, now)}`}
              </p>
            ) : null}

            <div className="mt-4 flex items-center gap-3">
              <Avatar src={null} name={`${r.firstName} ${r.lastName}`} size={40} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-navy">{r.firstName} {r.lastName}</p>
                <p className="truncate text-[12.5px] text-muted">{r.service}</p>
                <p className="truncate text-[12.5px] text-muted/80">{r.dentist}</p>
              </div>
            </div>

            <Link
              href={`/dashboard/patients/${r.patientId}`}
              className="btn-aqua mt-4 flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[13.5px] font-semibold transition-transform active:scale-[0.98]"
            >
              Open record
              <ChevronRightIcon width={15} height={15} />
            </Link>
          </>
        ) : (
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckIcon width={22} height={22} />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-navy">{hasRows ? 'All caught up' : 'No visits'}</p>
              <p className="text-[12.5px] text-muted">{hasRows ? 'Nothing left to see.' : 'Nothing is booked.'}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function DentistLoad({
  rows, now, selectedId, hrefFor,
}: {
  rows: ScheduleRow[]; now: Date; selectedId: string | null;
  hrefFor: (o: { dentistId?: string | null }) => string;
}) {
  const by = new Map<string, { id: string; name: string; photo: string | null; total: number; done: number }>();
  for (const r of rows) {
    if (r.status === 'cancelled') continue;
    const g = by.get(r.dentistId) ?? { id: r.dentistId, name: r.dentist, photo: r.dentistPhoto, total: 0, done: 0 };
    g.total += 1;
    if (phaseOf(r, now) === 'done') g.done += 1;
    by.set(r.dentistId, g);
  }
  const list = [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  if (list.length === 0) return null;
  const max = Math.max(...list.map((g) => g.total));

  return (
    <section aria-label="By dentist" className="card anim-rise px-5 py-4" style={delay(4)}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-navy">
          <ToothIcon width={16} height={16} className="text-aqua-ink" />
          By dentist
        </h2>
        {selectedId ? (
          <Link href={hrefFor({ dentistId: null })} className="text-[12px] font-semibold text-aqua-ink hover:underline">
            Show all
          </Link>
        ) : null}
      </header>

      <ul className="space-y-1">
        {list.map((g, i) => {
          const on = selectedId === g.id;
          return (
            <li key={g.id}>
              <Link
                href={hrefFor({ dentistId: on ? null : g.id })}
                aria-pressed={on}
                aria-label={`${on ? 'Stop filtering' : 'Filter to'} ${g.name}`}
                className={`block rounded-[12px] px-2 py-2 transition-colors ${on ? 'bg-powder' : 'hover:bg-powder/60'}`}
              >
                <span className="flex items-center gap-2.5">
                  <Avatar src={g.photo} name={g.name} size={28} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-navy">{g.name}</span>
                  <span className="text-[12px] text-muted tabular-nums">{g.done}/{g.total}</span>
                </span>
                {/* Track = this dentist's load relative to the busiest; fill = how much is done. */}
                <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-hairline" style={{ width: `${Math.max(18, (g.total / max) * 100)}%` }}>
                  <span className="anim-grow block h-full rounded-full bg-gradient-to-r from-cyan-glow to-aqua" style={{ width: `${Math.max(6, (g.done / g.total) * 100)}%`, ...delay(i + 4) }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Quiet({
  day, hrefFor, filtered,
}: {
  day: CalendarDay; hrefFor: (o: { shiftDays?: number; dentistId?: string | null }) => string; filtered: boolean;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="anim-pop flex h-14 w-14 items-center justify-center rounded-full bg-powder text-aqua-ink">
        <ToothIcon width={26} height={26} />
      </span>
      <p className="mt-4 text-[16px] font-semibold text-navy">A quiet day</p>
      <p className="mt-1 max-w-xs text-[13.5px] text-muted">
        {filtered ? 'This dentist has nothing booked on' : 'Nothing is booked for'}{' '}
        {formatClinicDate(clinicInstant(day, 12, 0))}.
      </p>
      <div className="mt-4 flex gap-4 text-[13px] font-semibold text-aqua-ink">
        {filtered ? <Link href={hrefFor({ dentistId: null })} className="hover:underline">Show all dentists</Link> : null}
        <Link href={hrefFor({ shiftDays: -1 })} className="hover:underline">Previous day</Link>
        <Link href={hrefFor({ shiftDays: 1 })} className="hover:underline">Next day</Link>
      </div>
    </div>
  );
}
