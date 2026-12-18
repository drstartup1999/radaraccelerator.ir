import {
  COACH_COMPANY_STATUS_LABELS,
  EXPORT_STATUS_LABELS,
  LEGAL_KIND_LABELS,
  MEMBER_ROLE_LABELS,
  type CoachCompanyDetail,
  type FileMeta,
} from '@radar/contracts';
import { Avatar, Badge, Card } from '@radar/ui';
import { ChevronRight, Download, FileSpreadsheet, FileText, History, ImageIcon, Phone, Presentation, Tag } from 'lucide-react';
import Link from 'next/link';
import { AnswerList } from '@/components/company/application';
import { formatBytes, formatJalaliDate, formatNumber, toPersianDigits } from '@/lib/format';
import { COACH_COMPANIES, CoachStatusBadge, coachFileBase, joinNames } from './bits';
import { AdmissionPanel } from './admission-panel';
import { CompanyNotes } from './company-notes';

const ICONS = { pdf: FileText, image: ImageIcon, word: FileText, excel: FileSpreadsheet, powerpoint: Presentation } as const;
const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const dayTime = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Section({ title, note, children, action }: { title: string; note?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="min-w-0">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          {note ? <p className="mt-0.5 text-sm text-muted">{note}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** Company overview for coaches (§3.2 B): one page with what a coach needs to understand the company. */
export function CoachCompanyOverview({ c }: { c: CoachCompanyDetail }) {
  const p = c.profile;
  const current = c.enrollments[0]!;
  const coaches = [...new Map(c.enrollments.flatMap((e) => e.coaches).map((x) => [x.id, x])).values()];
  const files: Record<string, FileMeta> = Object.fromEntries(c.documents.map((d) => [d.id, d]));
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
    <div className="space-y-6">
      <Link href={COACH_COMPANIES} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-link hover:underline">
        <ChevronRight className="size-4" aria-hidden />
        شرکت‌ها
      </Link>

      <Card className="p-5 md:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={c.name} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{c.name}</h1>
              <CoachStatusBadge status={current.status} long />
            </div>
            <p className="mt-1 text-[15px] text-muted">{[p.sector, p.city, `${formatNumber(c.members.length)} عضو`].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-4 text-[14.5px] sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-xs text-muted">برنامه</dt>
            <dd className="font-medium text-text-strong">{current.programTitle}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">وضعیت</dt>
            <dd className="font-medium text-text-strong">{COACH_COMPANY_STATUS_LABELS[current.status]}</dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center gap-1 text-xs text-muted"><Tag className="size-3.5" aria-hidden /> کوچ‌های تگ‌شده</dt>
            <dd className={coaches.length ? 'font-medium text-text-strong' : 'text-muted'}>{coaches.length ? joinNames(coaches.map((x) => x.fullName)) : 'هنوز کوچی تگ نشده (تگ با مدیر برنامه است)'}</dd>
          </div>
        </dl>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          {c.admission ? <AdmissionPanel initial={c.admission} /> : null}
          {c.application?.form ? (
            <AnswerList
              form={c.application.form.definition}
              answers={c.application.answers}
              files={files}
              fileBase={coachFileBase(c.id)}
              title="درخواست پذیرش"
              note={`${c.application.programTitle} · ارسال ${c.application.submittedAt ? day(c.application.submittedAt) : '—'}${c.application.submittedBy ? ` توسط ${c.application.submittedBy}` : ''} · نسخه‌ی ${formatNumber(c.application.form.version)} فرم «${c.application.form.name}»`}
            />
          ) : (
            <Section title="درخواست پذیرش">
              <p className="px-5 py-6 text-sm text-muted">درخواست ارسال‌شده‌ای در برنامه‌های شما ندارد.</p>
            </Section>
          )}

          <Section title="پروفایل شرکت" note="همان‌طور که شرکت امروز وارد کرده است.">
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
          </Section>

          <Section title="مدارک" note="مدارک عمومی شرکت و فایل‌های درخواست ارسال‌شده؛ فقط برای مشاهده و دانلود.">
            {c.documents.length ? (
              <ul className="divide-y divide-border">
                {c.documents.map((d) => {
                  const Icon = ICONS[d.kind];
                  return (
                    <li key={d.id} className="flex items-center gap-3 px-5 py-3.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link"><Icon className="size-5" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <a href={`${coachFileBase(c.id)}/${d.id}`} className="block truncate font-medium text-text-strong hover:underline" dir="auto">{d.name}</a>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                          <Badge tone={d.source === 'application' ? 'primary' : 'neutral'}>{d.source === 'application' ? 'درخواست' : 'مدرک شرکت'}</Badge>
                          <span>{formatBytes(d.size)}</span>
                          <span aria-hidden>·</span>
                          <span>{day(d.createdAt)}</span>
                        </div>
                      </div>
                      <a href={`${coachFileBase(c.id)}/${d.id}`} aria-label={`دانلود ${d.name}`} className="grid size-10 shrink-0 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text-strong">
                        <Download className="size-4.5" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">شرکت هنوز مدرکی بارگذاری نکرده است.</p>
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-6">
          <CompanyNotes companyId={c.id} initial={c.notes} />

          <Section title="اعضای تیم">
            <ul className="divide-y divide-border">
              {c.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
                  <Avatar name={m.fullName} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-text-strong">{m.fullName}</div>
                    <div className="truncate text-xs text-muted">{m.title ?? MEMBER_ROLE_LABELS[m.memberRole]}</div>
                  </div>
                  {m.mobile ? (
                    <a href={`tel:${m.mobile}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-control px-2 text-sm text-link hover:bg-surface-2" dir="ltr">
                      <Phone className="size-3.5" aria-hidden />
                      {toPersianDigits(m.mobile)}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="فعالیت شرکت">
            {c.activity.length ? (
              <ol className="space-y-3 border-s border-border ps-4 mx-5 my-5">
                {c.activity.map((a, i) => (
                  <li key={`${a.at}-${i}`} className="relative">
                    <span className={`absolute -start-[21px] top-1.5 size-2.5 rounded-full ring-4 ring-surface ${i === 0 ? 'bg-primary' : 'bg-border-strong'}`} aria-hidden />
                    <div className="font-medium text-text-strong">{a.label}</div>
                    <div className="text-sm text-muted">{[dayTime(a.at), a.by].filter(Boolean).join(' · ')}</div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted"><History className="size-4" aria-hidden /> هنوز فعالیتی ثبت نشده است.</p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
