import { describe, expect, it } from 'vitest';

import { dashboardHref, phaseOf, relative } from './dashboard-schedule';

const D = '3f2b8c1e-5d6a-4e7f-9a1b-2c3d4e5f6a7b';
const day = { year: 2026, month: 12, day: 31 };
const view = (over: Partial<{ viewingExplicitDate: boolean; selectedDentistId: string | null }> = {}) => ({
  day, viewingExplicitDate: false, selectedDentistId: null, ...over,
});

describe('dashboardHref', () => {
  it('is plain /dashboard for today with no filter', () => {
    expect(dashboardHref(view(), { today: true })).toBe('/dashboard');
  });

  it('moves a day, crossing a year boundary', () => {
    expect(dashboardHref(view(), { shiftDays: 1 })).toBe('/dashboard?date=2027-01-01');
    expect(dashboardHref(view(), { shiftDays: -1 })).toBe('/dashboard?date=2026-12-30');
  });

  it('keeps the dentist filter when the day changes', () => {
    expect(dashboardHref(view({ selectedDentistId: D }), { shiftDays: 1 })).toBe(`/dashboard?date=2027-01-01&dentist=${D}`);
  });

  it('keeps the filter when going back to today', () => {
    expect(dashboardHref(view({ viewingExplicitDate: true, selectedDentistId: D }), { today: true })).toBe(`/dashboard?dentist=${D}`);
  });

  it('keeps the viewed day when choosing a dentist', () => {
    expect(dashboardHref(view({ viewingExplicitDate: true }), { dentistId: D })).toBe(`/dashboard?date=2026-12-31&dentist=${D}`);
  });

  it('clears the filter without losing the day', () => {
    expect(dashboardHref(view({ viewingExplicitDate: true, selectedDentistId: D }), { dentistId: null })).toBe('/dashboard?date=2026-12-31');
  });

  it('does not invent a date when viewing today and only toggling a dentist', () => {
    expect(dashboardHref(view(), { dentistId: D })).toBe(`/dashboard?dentist=${D}`);
  });
});

const NOW = new Date('2026-12-15T15:00:00Z');
const at = (min: number) => new Date(NOW.getTime() + min * 60_000);
const appt = (status: string, startMin: number, endMin: number) => ({
  status, startsAt: at(startMin), endsAt: at(endMin),
});

describe('phaseOf', () => {
  it('a completed visit is done, whatever the clock says', () => {
    expect(phaseOf(appt('completed', -90, -45), NOW)).toBe('done');
    expect(phaseOf(appt('completed', 30, 60), NOW)).toBe('done');
  });

  it('cancelled and no-show are terminal', () => {
    expect(phaseOf(appt('cancelled', -10, 20), NOW)).toBe('cancelled');
    expect(phaseOf(appt('no_show', -10, 20), NOW)).toBe('no_show');
  });

  it('a booked visit that has not started is upcoming', () => {
    expect(phaseOf(appt('booked', 1, 46), NOW)).toBe('upcoming');
  });

  it('is live from the very instant it starts, until the instant it ends', () => {
    expect(phaseOf(appt('booked', 0, 45), NOW)).toBe('live'); // startsAt === now
    expect(phaseOf(appt('booked', -44, 1), NOW)).toBe('live');
  });

  it('needs closing once its end has passed and nobody marked it complete', () => {
    expect(phaseOf(appt('booked', -45, 0), NOW)).toBe('overdue'); // endsAt === now
    expect(phaseOf(appt('booked', -120, -75), NOW)).toBe('overdue');
  });
});

describe('relative', () => {
  it.each([
    [25, 'in 25 min'],
    [-12, '12 min ago'],
    [60, 'in 1 h'],
    [198, 'in 3 h 18 min'],
    [-135, '2 h 15 min ago'],
    [0, 'now'],
  ])('%i minutes → %s', (mins, text) => {
    expect(relative(at(mins), NOW)).toBe(text);
  });

  it('rounds sub-minute differences to "now" instead of "in 0 min"', () => {
    expect(relative(new Date(NOW.getTime() + 20_000), NOW)).toBe('now');
  });
});
