import { EXPORT_STATUS_LABELS, LEGAL_KIND_LABELS, type CompanyProfile } from '@radar/contracts';
import { toPersianDigits } from '@/lib/format';

/** Company profile as two lists: short facts in a grid, long answers below (staff views). */
export function ProfileFacts({ p }: { p: CompanyProfile }) {
  const facts: [string, string | null][] = [
    ['نوع', LEGAL_KIND_LABELS[p.legalKind]],
    ['شناسه‌ی ملی', p.nationalId ? toPersianDigits(p.nationalId) : null],
    ['سال تأسیس', p.foundedYear ? toPersianDigits(p.foundedYear) : null],
    ['صنعت', p.sector],
    ['شهر', p.city],
    ['وضعیت صادرات', p.exportStatus ? EXPORT_STATUS_LABELS[p.exportStatus] : null],
    ['کشورهای صادراتی', p.exportCountries.length ? p.exportCountries.join('، ') : null],
    ['تلفن', p.phone ? toPersianDigits(p.phone) : null],
    ['ایمیل', p.email],
    ['وب‌سایت', p.website],
  ];
  const longs: [string, string | null][] = [
    ['محصولات و خدمات', p.products],
    ['مدل کسب‌وکار', p.businessModel],
    ['بازار داخلی', p.domesticMarket],
    ['توضیح صادرات', p.exportNote],
    ['نشانی', p.address],
  ];
  return (
    <>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-5 text-[14.5px] sm:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className={v ? 'break-words text-text-strong' : 'text-muted'} dir={k === 'ایمیل' || k === 'وب‌سایت' ? 'auto' : undefined}>{v ?? 'وارد نشده'}</dd>
          </div>
        ))}
      </dl>
      <dl className="space-y-3 border-t border-border px-5 py-5 text-[14.5px]">
        {longs.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted">{k}</dt>
            <dd className={v ? 'whitespace-pre-line break-words leading-7 text-text-strong' : 'text-muted'}>{v ?? 'وارد نشده'}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
