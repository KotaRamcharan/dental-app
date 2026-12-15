'use client';

import { ErrorPanel } from '@/components/error-panel';

/**
 * Renders inside the dashboard layout, so the sidebar survives and staff can
 * navigate away instead of losing the whole shell to one failed query.
 */
export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorPanel error={error} retry={retry} homeHref="/dashboard" homeLabel="Today’s schedule" />;
}
