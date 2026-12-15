import { describe, expect, it, vi } from 'vitest';

const row = {
  id: 'd1',
  displayName: 'Dr. Sarah Johnson',
  title: 'DDS',
  specialty: null,
  bio: null,
  photoUrl: null,
  isActive: true,
};
const selected: unknown[] = [];

vi.mock('@/lib/auth', () => ({ requireAuth: async () => ({ id: 'u1' }) }));
vi.mock('@/db', () => {
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: async () => [row],
  };
  return { db: { select: (cols?: unknown) => (selected.push(cols), chain) } };
});

async function get(query = '') {
  const { GET } = await import('./route');
  return GET(new Request(`http://x/api/dentists${query}`));
}

describe('GET /api/dentists', () => {
  it('never selects the internal userId column', async () => {
    selected.length = 0;
    await get();
    const cols = selected[0] as Record<string, unknown>;
    // Explicit columns, not `select()` — which would include dentists.userId.
    expect(cols).toBeDefined();
    expect(Object.keys(cols)).not.toContain('userId');
  });

  it('rejects a malformed serviceId with a 400 instead of a Postgres error', async () => {
    const res = await get('?serviceId=garbage');
    expect(res.status).toBe(400);
  });

  it('accepts a real serviceId', async () => {
    const res = await get('?serviceId=3f2b8c1e-5d6a-4e7f-9a1b-2c3d4e5f6a7b');
    expect(res.status).toBe(200);
  });
});
