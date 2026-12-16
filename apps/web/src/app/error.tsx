'use client';

import { Button } from '@radar/ui';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="grid min-h-[70dvh] place-items-center px-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">مشکلی پیش آمد</h1>
        <p className="mt-2 text-muted">اطلاعات این صفحه بارگذاری نشد. چند لحظه بعد دوباره تلاش کنید.</p>
        <Button variant="secondary" className="mt-7" onClick={reset}>تلاش دوباره</Button>
      </div>
    </main>
  );
}
