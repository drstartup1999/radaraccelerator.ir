import { Card, Skeleton } from '@radar/ui';

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="در حال بارگذاری">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-11 w-full max-w-sm" />
      <Card className="space-y-3 p-4">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
      </Card>
    </div>
  );
}
