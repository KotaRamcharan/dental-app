'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

/**
 * Last resort: a render error in the root layout itself, which no page boundary
 * sees. It replaces the layout, so the stylesheet and fonts are not there —
 * hence inline styles, and no dependency on the design system.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f7fbff',
          color: '#17324a',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          padding: 24,
        }}
      >
        <main role="alert" style={{ maxWidth: 420, textAlign: 'center' }}>
          <h1 style={{ fontSize: 24, margin: '0 0 8px' }}>Something went wrong</h1>
          <p style={{ color: '#72889a', lineHeight: 1.5, margin: '0 0 24px' }}>
            The page failed to load. Trying again usually fixes it.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              background: '#24d4df',
              color: '#17324a',
              border: 0,
              borderRadius: 999,
              padding: '12px 24px',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
          {error.digest ? (
            <p style={{ color: '#72889a', fontSize: 12, marginTop: 24 }}>Reference {error.digest}</p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
