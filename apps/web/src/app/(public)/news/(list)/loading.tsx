import { Skeleton } from '@radar/ui';

/** Shown while a public page loads its content from the API. */
export default function Loading() {
  return (
    <div role="status" aria-label="در حال بارگذاری" className="px-3 pt-3 md:px-5 md:pt-5">
      <div className="mx-auto max-w-[1360px] rounded-hero bg-surface-2 px-5 py-14 md:px-8 md:py-24">
        <div className="mx-auto max-w-[1200px] space-y-5">
          <Skeleton className="h-7 w-48 rounded-full" />
          <Skeleton className="h-14 w-full max-w-[560px]" />
          <Skeleton className="h-5 w-full max-w-[440px]" />
          <div className="flex gap-3 pt-3"><Skeleton className="h-12 w-40" /><Skeleton className="h-12 w-36" /></div>
        </div>
      </div>
      <div className="mx-auto mt-16 grid max-w-[1200px] grid-cols-1 gap-4 px-2 sm:grid-cols-2 md:px-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-44 rounded-card" />)}
      </div>
    </div>
  );
}
