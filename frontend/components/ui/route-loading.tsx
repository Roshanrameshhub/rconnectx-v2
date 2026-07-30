export function RouteLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="h-36 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted sm:col-span-2 lg:col-span-1" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}
