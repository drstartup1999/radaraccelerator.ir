/** Skeleton while a workspace page loads (no spinner-only screens). */
export function WorkspaceLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="در حال بارگذاری">
      <div className="h-9 w-64 rounded-control bg-surface-2" />
      <div className="h-24 rounded-card bg-surface-2" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-36 rounded-card bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
