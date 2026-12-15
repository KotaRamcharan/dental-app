/**
 * Shown while a dashboard page's queries run. Shaped like the pages it stands
 * in for (a header, stat tiles, a list) so the swap does not jump.
 */
export default function DashboardLoading() {
  const bar = 'animate-pulse rounded-full bg-hairline';
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-6">
      <span className="sr-only">Loading…</span>
      <div className={`${bar} h-8 w-56`} />
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-24 animate-pulse" />
        ))}
      </div>
      <div className="card space-y-4 p-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-hairline" />
            <div className="flex-1 space-y-2">
              <div className={`${bar} h-3.5 w-1/3`} />
              <div className={`${bar} h-3 w-1/2`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
