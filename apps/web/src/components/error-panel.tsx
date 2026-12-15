'use client';

import * as Sentry from '@sentry/nextjs';
import Link from 'next/link';
import { useEffect } from 'react';

import { LogoMark } from './icons';

/**
 * The shared body of the error boundaries (`app/error.tsx` for the public site,
 * `app/dashboard/error.tsx` inside the dashboard chrome).
 *
 * What it shows is deliberately generic. Next replaces a Server Component's
 * error message with a generic one plus a `digest` before it reaches the
 * browser, and this is a PHI app: a query error can carry bound values, so
 * nothing from `error.message` is ever rendered. The digest is safe to show and
 * is what support needs to find the server-side log.
 *
 * `retry` is the Next 16 name — it was `reset` before.
 */
export function ErrorPanel({
  error,
  retry,
  homeHref,
  homeLabel,
  fullPage = false,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  homeHref: string;
  homeLabel: string;
  /** The public site has no surrounding chrome, so it centres itself. */
  fullPage?: boolean;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className={fullPage ? 'flex min-h-dvh items-center justify-center px-5 py-12' : 'py-10'}>
      <div
        role="alert"
        className="card card-floating mx-auto flex max-w-md flex-col items-center px-8 py-10 text-center"
      >
        <LogoMark size={44} />
        <h1 className="mt-5 text-[22px] font-bold tracking-tight text-navy">
          Something went wrong
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          That didn’t load. It’s on our side, not yours, and nothing you entered has been lost.
          Trying again usually fixes it.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="btn-aqua rounded-full px-5 py-2.5 text-[14px] font-semibold transition-transform active:scale-[0.98]"
          >
            Try again
          </button>
          <Link
            href={homeHref}
            className="btn-glass rounded-full px-5 py-2.5 text-[14px] font-semibold transition-transform active:scale-[0.98]"
          >
            {homeLabel}
          </Link>
        </div>

        {error.digest ? (
          <p className="mt-6 text-[12px] text-muted">
            Reference <span className="font-mono">{error.digest}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
