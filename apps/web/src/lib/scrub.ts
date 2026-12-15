/**
 * Drizzle throws `Failed query: <sql>\nparams: <bound values>` — and the bound
 * values are patient rows. Keep the SQL, which is the half that identifies the
 * bug, and drop the values.
 *
 * Its own module, with no imports, so the browser Sentry config can use it too
 * without dragging the server's dependencies (zod, the Sentry server SDK) into
 * the client bundle. `lib/http.ts` re-exports it for the server callers.
 */
export function scrubQuery(message: string): string {
  return message.replace(/\nparams: [\s\S]*/, '\nparams: [scrubbed]');
}
