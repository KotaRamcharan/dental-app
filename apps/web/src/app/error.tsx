'use client';

import { ErrorPanel } from '@/components/error-panel';

/** A render or data error anywhere in the public site. The dashboard has its own, inside its chrome. */
export default function SiteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorPanel error={error} retry={retry} homeHref="/" homeLabel="Back to home" fullPage />;
}
