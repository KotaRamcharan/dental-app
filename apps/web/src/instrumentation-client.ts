import * as Sentry from '@sentry/nextjs';

import { scrubQuery } from './lib/scrub';

// The staff dashboard. No DSN leaves the SDK disabled.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,

  // The error boundaries report from the browser now, and in development Next
  // does not redact a server error's message: a Drizzle failure arrives with
  // its bound values, which are patient rows. Same scrub as the server config.
  beforeSend: (event) => {
    for (const e of event.exception?.values ?? []) {
      if (e.value) e.value = scrubQuery(e.value);
    }
    return event;
  },

  // ponytail: no session replay. The dashboard renders patient names, DOBs and
  // medical histories, so recording it would put PHI in Sentry as video — the
  // one thing CLAUDE.md rules out. Add it only masked, and only deliberately.
});

/** App Router navigation spans. */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
