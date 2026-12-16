import { Card } from '@radar/ui';

export function PublicPlaceholder({ title, checkpoint }: { title: string; checkpoint: string }) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-14 md:px-8 md:py-20">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      <Card className="mt-8 border-dashed px-6 py-16 text-center text-muted">
        [جای‌گذار] طراحی و محتوای این صفحه در نقطه‌ی بازبینی {checkpoint} ساخته می‌شود.
      </Card>
    </div>
  );
}
