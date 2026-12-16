'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { RefreshIcon } from '@/components/icons';

/**
 * Re-runs the page's server queries. Deliberately a button, not a timer: every
 * render of the schedule writes an audit row (it lists patient names), and a
 * background poll would fill the audit log with reads nobody made. A staff
 * member pressing this is a read they chose to make.
 */
export function RefreshButton({ updatedLabel }: { updatedLabel: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      onClick={() => start(() => router.refresh())}
      disabled={pending}
      data-busy={pending}
      aria-label={`Refresh the schedule. Last updated ${updatedLabel}.`}
      className="spin-once btn-glass flex items-center gap-2 rounded-full py-2 pr-4 pl-3 text-[13px] font-medium transition-transform active:scale-[0.97] disabled:opacity-70"
    >
      <RefreshIcon width={16} height={16} />
      <span className="hidden text-muted sm:inline">Updated {updatedLabel}</span>
      <span className="sm:hidden">Refresh</span>
    </button>
  );
}
