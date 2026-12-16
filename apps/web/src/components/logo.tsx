import { cn } from '@radar/ui';

/**
 * Brand logo. PLACEHOLDER until the official SVG files arrive (docs/process/inputs-needed.md):
 * the brand book forbids recreating the logo, so the symbol slot is a clearly marked empty frame
 * and the name is plain text. Replace by reading BrandTokens.logo.* once uploaded.
 */
export function Logo({ name = 'رادار', tagline, compact = false, className }: { name?: string; tagline?: string; compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-dashed border-border-strong text-[9px] leading-none text-muted"
        title="جای لوگو (فایل رسمی هنوز دریافت نشده)"
      >
        لوگو
      </span>
      {compact ? null : (
        <span className="flex flex-col leading-tight">
          <span className="text-[17px] font-extrabold tracking-tight text-text-strong">{name}</span>
          {tagline ? <span className="text-[11px] text-muted">{tagline}</span> : null}
        </span>
      )}
    </span>
  );
}
