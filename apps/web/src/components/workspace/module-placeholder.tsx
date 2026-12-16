import type { NavItem } from '@radar/contracts';
import { Card } from '@radar/ui';
import { Construction } from 'lucide-react';
import { BUILT_IN } from '@/lib/roadmap';
import { NavIconView } from '../icons';
import { StateBadge } from './state-badge';

/** Clearly marked placeholder: this module's real page arrives at the checkpoint named here. */
export function ModulePlaceholder({ item }: { item: NavItem }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-4">
        <div className="grid size-12 place-items-center rounded-2xl border border-border bg-surface text-link">
          <NavIconView name={item.icon} className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold md:text-[28px]">{item.label}</h1>
            <StateBadge state={item.state} />
          </div>
          <p className="mt-1 text-muted">{item.description}</p>
        </div>
      </div>
      {item.gate && item.state === 'limited' ? (
        <div className="rounded-card border border-border bg-primary-soft px-5 py-4 text-[15px]">{item.gate.reason}</div>
      ) : null}
      <Card className="grid place-items-center border-dashed px-6 py-16 text-center">
        <Construction className="mb-4 size-9 text-muted" aria-hidden strokeWidth={1.5} />
        <div className="font-semibold text-text-strong">محتوای این بخش هنوز ساخته نشده است</div>
        <p className="mt-1 max-w-md text-sm text-muted">
          این صفحه فقط اسکلت است و در نقطه‌ی بازبینی {BUILT_IN[item.key] ?? 'بعدی'} ساخته می‌شود.
        </p>
      </Card>
    </div>
  );
}
