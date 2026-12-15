import { beforeEach, describe, expect, it, vi } from 'vitest';

const patient = { id: 'p1', firstName: 'Ada', lastName: 'L', isSelf: true, accountUserId: 'u1' };
const update = vi.fn();

vi.mock('@/lib/auth', () => ({
  requireAuth: async () => ({ id: 'u1' }),
  requireOwnedPatient: async () => patient,
}));
vi.mock('@/db', () => ({
  db: {
    update: (...a: unknown[]) => {
      update(...a);
      return {
        set: () => ({ where: () => ({ returning: async () => [{ ...patient, firstName: 'Grace' }] }) }),
      };
    },
  },
}));

const ctx = { params: Promise.resolve({ id: 'p1' }) };
const patch = async (body: unknown) => {
  const { PATCH } = await import('./route');
  return PATCH(new Request('http://x', { method: 'PATCH', body: JSON.stringify(body) }), ctx);
};

describe('PATCH /api/patients/[id]', () => {
  beforeEach(() => vi.clearAllMocks());

  it('treats an empty edit as a no-op and returns the current profile, not a 500', async () => {
    const res = await patch({});
    expect(res.status).toBe(200);
    expect((await res.json()).patient.firstName).toBe('Ada');
    // `.set({})` would make Drizzle throw.
    expect(update).not.toHaveBeenCalled();
  });

  it('still applies a real edit', async () => {
    const res = await patch({ firstName: 'Grace' });
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledTimes(1);
    expect((await res.json()).patient.firstName).toBe('Grace');
  });
});
