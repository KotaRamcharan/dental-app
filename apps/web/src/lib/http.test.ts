import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it } from 'vitest';

import { badRequest, json, readJson, route, scrubQuery, unavailable } from './http';

/**
 * The message Drizzle throws carries the bound parameters, and the bound
 * parameters are patient rows. This is the guard between that and a Sentry
 * event, so it is checked against a real `DrizzleQueryError` rather than a
 * hand-written string that could drift from the format the ORM actually uses.
 */
describe('scrubQuery', () => {
  it('drops the bound parameters and keeps the SQL', () => {
    const err = new DrizzleQueryError(
      'insert into "patients" ("first_name", "dob") values ($1, $2)',
      ['Yusuf', '1981-04-02'],
      new Error('duplicate key value violates unique constraint')
    );

    const scrubbed = scrubQuery(err.message);

    expect(scrubbed).not.toContain('Yusuf');
    expect(scrubbed).not.toContain('1981-04-02');
    expect(scrubbed).toContain('insert into "patients"');
  });

  it('leaves an error that carries no parameters alone', () => {
    expect(scrubQuery('connect ECONNREFUSED')).toBe('connect ECONNREFUSED');
  });
});

describe('json', () => {
  it('marks every response no-store — they carry signed URLs and patient rows', () => {
    expect(json({ ok: true }).headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('readJson', () => {
  const post = (body?: string) => new Request('http://x/api', { method: 'POST', body });

  it('parses a valid body', async () => {
    expect(await readJson(post('{"a":1}'))).toEqual({ a: 1 });
  });

  it.each([['an empty body', undefined], ['malformed JSON', '{"a":'], ['plain text', 'hello']])(
    'turns %s into a 400, not an unknown error',
    async (_label, body) => {
      await expect(readJson(post(body))).rejects.toMatchObject({
        status: 400,
        message: 'Request body must be valid JSON',
      });
    }
  );

  it('is a clean 400 through route(), with no 500 and nothing for Sentry', async () => {
    const handler = route(async (req: Request) => json({ got: await readJson(req) }));
    const res = await handler(post('{nope'));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Request body must be valid JSON' });
  });
});

describe('error responses', () => {
  it('are no-store too — an error for one caller must not be cached for another', async () => {
    const res = await route(async () => {
      throw badRequest('nope');
    })();
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('reports a missing server dependency as 503, not as the caller\'s fault', async () => {
    const res = await route(async () => {
      throw unavailable('Stream is not configured', 'stream_unconfigured');
    })();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Stream is not configured', code: 'stream_unconfigured' });
  });
});
