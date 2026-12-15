import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A server action is a public endpoint, so the rules the button follows have to
 * be enforced here too: a stale tab or a hand-made request must not be able to
 * complete a cancelled visit, close one that has not happened, or push a
 * patient's lastVisitAt into the future.
 */

const UUID = '3f2b8c1e-5d6a-4e7f-9a1b-2c3d4e5f6a7b';
const past = new Date(Date.now() - 3600_000);
const future = new Date(Date.now() + 86_400_000);

let existing: { id: string; status: string; startsAt: Date; patientId: string } | undefined;
let updateReturns: unknown[] = [];
let dbThrows = false;
const updates: unknown[] = [];

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth', () => ({ requireStaff: async () => ({ id: 'staff-1' }) }));
vi.mock('@/lib/audit', () => ({ audit: vi.fn() }));
vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: async () => {
          if (dbThrows) throw new Error('connection terminated: params: Yusuf');
          return existing ? [existing] : [];
        },
      }),
    }),
    update: () => ({
      set: (v: unknown) => {
        updates.push(v);
        return { where: () => ({ returning: async () => updateReturns, then: undefined }) };
      },
    }),
    insert: () => ({ values: async () => undefined }),
  },
}));

const run = async (id: string) => (await import('./actions')).completeAppointment(id);

describe('completeAppointment', () => {
  beforeEach(() => {
    existing = { id: UUID, status: 'booked', startsAt: past, patientId: 'p1' };
    updateReturns = [{ id: UUID, patientId: 'p1', startsAt: past }];
    dbThrows = false;
    updates.length = 0;
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('completes a booked visit that has started', async () => {
    expect(await run(UUID)).toEqual({ ok: true });
    expect(updates.length).toBe(2); // the appointment, then the patient's lastVisitAt
  });

  it('rejects an id that is not a uuid without touching the database', async () => {
    expect(await run('not-a-uuid')).toEqual({ error: 'Appointment not found' });
    expect(updates.length).toBe(0);
  });

  it('reports an unknown appointment', async () => {
    existing = undefined;
    expect(await run(UUID)).toEqual({ error: 'Appointment not found' });
  });

  it.each(['cancelled', 'completed', 'rescheduled'])('refuses a %s visit', async (status) => {
    existing = { ...existing!, status };
    const res = await run(UUID);
    expect(res).toEqual({ error: `This appointment is already ${status}.` });
    expect(updates.length).toBe(0);
  });

  it('refuses a visit that has not started, so lastVisitAt never lands in the future', async () => {
    existing = { ...existing!, startsAt: future };
    expect(await run(UUID)).toEqual({ error: "This appointment hasn't started yet." });
    expect(updates.length).toBe(0);
  });

  it('loses gracefully when someone else completes it first', async () => {
    updateReturns = []; // the status-guarded UPDATE matched nothing
    expect(await run(UUID)).toEqual({ error: 'This appointment was just updated by someone else.' });
    expect(updates.length).toBe(1); // never reaches the patient update
  });

  it('turns a database failure into a message, and never logs the bound values', async () => {
    dbThrows = true;
    expect(await run(UUID)).toEqual({ error: 'Something went wrong. Please try again.' });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain('Yusuf');
  });
});
