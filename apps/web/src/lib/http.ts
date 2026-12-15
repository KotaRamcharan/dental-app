import * as Sentry from '@sentry/nextjs';
import { ZodError } from 'zod';

import { scrubQuery } from './scrub';

/** Thrown anywhere below a route handler; `route()` turns it into a response. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string
  ) {
    super(message);
  }
}

export const unauthorized = (m = 'Sign in required') => new ApiError(401, m);
export const forbidden = (m = 'Not allowed') => new ApiError(403, m);
export const notFound = (m = 'Not found') => new ApiError(404, m);
export const badRequest = (m: string) => new ApiError(400, m);
export const conflict = (m: string, code?: string) => new ApiError(409, m, code);
/** A dependency this deployment has not been given credentials for — the server's gap, not the caller's. */
export const unavailable = (m: string, code?: string) => new ApiError(503, m, code);

/** Postgres exclusion-constraint violation — the double-booking guard firing. */
export function isExclusionViolation(err: unknown): boolean {
  const code = (err as { code?: string; cause?: { code?: string } })?.code
    ?? (err as { cause?: { code?: string } })?.cause?.code;
  return code === '23P01';
}

/** Kept importable from here — callers and tests predate `./scrub`. */
export { scrubQuery } from './scrub';

/**
 * `req.json()` throws a bare `SyntaxError` on an empty or malformed body, which
 * `route()` would otherwise treat as an unknown bug: a 500 to the client and a
 * Sentry event for what is simply a bad request. Every handler that reads a
 * body goes through here instead.
 */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw badRequest('Request body must be valid JSON');
  }
}

export function json(data: unknown, status = 200) {
  // Every response from this helper is scoped to the caller — a patient's own
  // records, and signed attachment URLs that are identity-specific and expire.
  // Nothing here is shared, so nothing here is cacheable.
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * Wraps a route handler so thrown errors become clean JSON instead of a 500.
 * Keeps every handler down to its actual business logic.
 */
export function route<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) {
        return Response.json(
          { error: err.message, code: err.code },
          { status: err.status, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      if (err instanceof ZodError) {
        return Response.json(
          { error: 'Invalid request', issues: err.issues.map((i) => ({ path: i.path, message: i.message })) },
          { status: 400 }
        );
      }
      // This catch is why Sentry sees anything server-side at all: `route()`
      // wraps every API handler, so `onRequestError` never gets a look in.
      //
      // The `beforeSend` in `sentry.server.config.ts` scrubs the bound
      // parameters off the message before this leaves the process.
      Sentry.captureException(err);
      // Never echo the raw error to the client: it can carry query text, and
      // query text can carry PHI. The log line is inside the boundary but still
      // gets the same scrub — a log sink is one export away from not being.
      console.error(
        '[api] unhandled error',
        err instanceof Error ? scrubQuery(err.message) : err
      );
      return Response.json({ error: 'Something went wrong' }, { status: 500 });
    }
  };
}
