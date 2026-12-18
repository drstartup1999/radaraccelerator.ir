'use client';

import { PERMISSION_AREAS, type AdminPermission, type PermissionLevel } from '@radar/contracts';
import { cn } from '@radar/ui';
import { Check, Minus } from 'lucide-react';

const COLUMNS: { level: PermissionLevel; label: string }[] = [
  { level: 'view', label: 'دیدن' },
  { level: 'manage', label: 'مدیریت' },
  { level: 'sensitive', label: 'اقدام حساس' },
];

/**
 * Area × level grid (design 1.3). Read-only it shows what a user or profile can do; editable it toggles
 * permissions. Choosing manage or a sensitive action also ticks view, since those imply it.
 */
export function PermissionMatrix({ value, onChange, disabled, caption }: { value: readonly AdminPermission[]; onChange?: (next: AdminPermission[]) => void; disabled?: boolean; caption: string }) {
  const has = new Set(value);
  const editable = !!onChange && !disabled;

  function toggle(area: (typeof PERMISSION_AREAS)[number], level: PermissionLevel, extra?: AdminPermission) {
    const perm = extra ?? area.levels[level]!.permission;
    const next = new Set(has);
    if (next.has(perm)) {
      next.delete(perm);
      // Without view nothing else in the area makes sense.
      if (level === 'view' && !extra) for (const l of [...Object.values(area.levels), ...(area.extra ?? [])]) next.delete(l!.permission);
    } else {
      next.add(perm);
      if (level !== 'view' && area.levels.view) next.add(area.levels.view.permission);
    }
    onChange!([...next]);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-[14px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="pb-2 text-start font-medium">بخش</th>
            {COLUMNS.map((c) => (
              <th key={c.level} scope="col" className="w-[88px] pb-2 text-center font-medium">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSION_AREAS.map((area) => [
            <tr key={area.key} className="border-t border-border">
              <th scope="row" className="py-2.5 pe-2 text-start font-normal text-text">{area.label}</th>
              {COLUMNS.map((c) => {
                const level = area.levels[c.level];
                if (!level) {
                  return (
                    <td key={c.level} className="py-2.5 text-center text-border-strong">
                      <Minus className="mx-auto size-4" aria-label="برای این بخش تعریف نشده" />
                    </td>
                  );
                }
                const on = has.has(level.permission);
                const label = `${area.label}: ${level.label}`;
                return (
                  <td key={c.level} className="py-1.5 text-center">
                    {editable ? (
                      <label className="relative mx-auto grid size-11 cursor-pointer place-items-center" title={level.label}>
                        <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(area, c.level)} aria-label={label} />
                        <span className={cn('grid size-6 place-items-center rounded-[6px] border transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]', on ? 'border-primary bg-primary text-black' : 'border-border-strong bg-surface hover:border-link')}>
                          {on ? <Check className="size-3.5" aria-hidden /> : null}
                        </span>
                      </label>
                    ) : (
                      <span className={cn('mx-auto grid size-6 place-items-center rounded-[6px] border', on ? 'border-primary bg-primary text-black' : 'border-border-strong')} role="img" aria-label={`${label}: ${on ? 'دارد' : 'ندارد'}`} title={level.label}>
                        {on ? <Check className="size-3.5" aria-hidden /> : null}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>,
            ...(area.extra ?? []).map((x) => {
              const on = has.has(x.permission);
              const label = `${area.label}: ${x.label}`;
              return (
                <tr key={x.permission}>
                  <th scope="row" className="py-1 ps-4 pe-2 text-start text-[13.5px] font-normal text-muted">{x.label}</th>
                  <td />
                  <td />
                  <td className="py-1 text-center">
                    {editable ? (
                      <label className="relative mx-auto grid size-11 cursor-pointer place-items-center" title={x.label}>
                        <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(area, 'sensitive', x.permission)} aria-label={label} />
                        <span className={cn('grid size-6 place-items-center rounded-[6px] border transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]', on ? 'border-primary bg-primary text-black' : 'border-border-strong bg-surface hover:border-link')}>
                          {on ? <Check className="size-3.5" aria-hidden /> : null}
                        </span>
                      </label>
                    ) : (
                      <span className={cn('mx-auto grid size-6 place-items-center rounded-[6px] border', on ? 'border-primary bg-primary text-black' : 'border-border-strong')} role="img" aria-label={`${label}: ${on ? 'دارد' : 'ندارد'}`} title={x.label}>
                        {on ? <Check className="size-3.5" aria-hidden /> : null}
                      </span>
                    )}
                  </td>
                </tr>
              );
            }),
          ])}
        </tbody>
      </table>
    </div>
  );
}
