import Link from 'next/link';

import { Card, EmptyState } from '@/components/ui';

/** `notFound()` from a dashboard page — a patient link that is stale or mistyped. */
export default function DashboardNotFound() {
  return (
    <Card>
      <EmptyState>
        <p className="font-semibold text-navy">We couldn’t find that page</p>
        <p className="mt-1">The record may have been removed, or the link is incorrect.</p>
        <p className="mt-4 flex justify-center gap-4">
          <Link href="/dashboard" className="font-semibold text-aqua-ink hover:underline">
            Today’s schedule
          </Link>
          <Link href="/dashboard/patients" className="font-semibold text-aqua-ink hover:underline">
            All patients
          </Link>
        </p>
      </EmptyState>
    </Card>
  );
}
