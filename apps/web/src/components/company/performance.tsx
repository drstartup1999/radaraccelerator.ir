import { COUNCIL_OUTCOME_LABELS, ROADMAP_PHASE_STATE_LABELS, type CompanyPerformanceView } from '@radar/contracts';
import { Alert, Badge, Card, StatePanel, StatTile } from '@radar/ui';
import { Archive, BookOpen, ClipboardList, FileText, FolderOpen, GraduationCap, History, ListChecks, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatJalaliDate, formatJalaliDateTime } from '@/lib/format';

/** Company › «عملکرد و سوابق» (Company §13.6, P-53): progress, shareable results, the program path and the archive. */

const n = (x: number) => x.toLocaleString('fa-IR');
const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });
const ymd = (s: string) => formatJalaliDate(new Date(`${s}T12:00:00Z`), { dateStyle: 'medium' });
const pct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
const PHASE_TONE = { done: 'success', current: 'primary', upcoming: 'neutral' } as const;
const OUTCOME_TONE = { accepted: 'success', conditional: 'warning', rejected: 'danger' } as const;

function Section({ title, icon, children, lead }: { title: string; icon: ReactNode; lead?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold [&_svg]:size-5 [&_svg]:text-muted">{icon}{title}</h2>
        {lead ? <p className="mt-1 text-sm leading-7 text-muted">{lead}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
    </div>
  );
}

export function PerformanceView({ p }: { p: CompanyPerformanceView }) {
  const graduated = p.position === 'graduated';
  const t = p.tasks;
  const taskTotal = t ? t.open + t.submitted + t.revision + t.done : 0;
  const r = p.reports;
  const rm = p.roadmap;
  const archive = [
    { href: '/workspace/tasks', icon: <ListChecks aria-hidden />, title: 'وظایف و تحویل‌ها', text: 'همه‌ی وظایف، کارهای ارسال‌شده و بازخوردها.' },
    { href: '/workspace/tasks/reports', icon: <FileText aria-hidden />, title: 'گزارش‌های دوره‌ای', text: 'گزارش‌های فرستاده‌شده و نتیجه‌ی بررسی.' },
    { href: '/workspace/program', icon: <BookOpen aria-hidden />, title: 'نقشه‌ی راه و آموزش', text: 'فازها، اهداف و دوره‌های گذرانده‌شده.' },
    { href: '/workspace/communication/records', icon: <ClipboardList aria-hidden />, title: 'صورت‌جلسه‌ها و اقدام‌ها', text: 'خلاصه‌ی جلسه‌ها با تیم شتاب‌دهنده.' },
    { href: '/workspace/company/documents', icon: <FolderOpen aria-hidden />, title: 'مدارک شرکت', text: 'مدارک درخواست، شرط‌ها و فایل‌های برنامه.' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">عملکرد و سوابق</h1>
        <p className="mt-1 max-w-3xl text-muted">
          {p.program ? `«${p.program.title}»` : 'برنامه‌ی شتاب‌دهی'}
          {p.since ? `، شرکت‌کننده از ${day(p.since)}` : ''}
          {p.graduatedAt ? `، فارغ‌التحصیل ${day(p.graduatedAt)}` : ''}
        </p>
      </div>
      {graduated ? <Alert tone="info" title="بایگانی، فقط مشاهده">برنامه به پایان رسیده است؛ همه‌ی سوابق، گزارش‌ها و مدارک برای مشاهده در دسترس می‌ماند.</Alert> : null}

      <Section title="نمای عملکرد" icon={<ShieldCheck aria-hidden />} lead="از داده‌های خود برنامه: نقشه‌ی راه، وظایف، گزارش‌ها و آموزش.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="اهداف محقق‌شده" value={rm ? `${n(rm.progress.objectives.done)} از ${n(rm.progress.objectives.total)}` : '—'} hint={rm ? <Bar value={pct(rm.progress.objectives.done, rm.progress.objectives.total)} label="پیشرفت اهداف" /> : 'نقشه‌ی راه هنوز ساخته نشده است.'} />
          <StatTile label="نقاط عطف" value={rm ? `${n(rm.progress.milestones.done)} از ${n(rm.progress.milestones.total)}` : '—'} hint={rm ? (rm.progress.milestones.overdue ? <span className="text-danger">{n(rm.progress.milestones.overdue)} عقب‌تر از برنامه</span> : rm.progress.next ? `بعدی: ${rm.progress.next.title}` : 'بدون تأخیر') : undefined} />
          <StatTile label="وظایف انجام‌شده" value={t ? `${n(t.done)} از ${n(taskTotal)}` : '—'} hint={t ? (t.overdue ? <span className="text-danger">{n(t.overdue)} گذشته از مهلت</span> : `${n(t.open + t.revision)} در جریان، ${n(t.submitted)} در انتظار بررسی`) : undefined} />
          <StatTile label="گزارش‌های تأییدشده" value={r ? n(r.accepted) : '—'} hint={r ? (r.overdue ? <span className="text-danger">{n(r.overdue)} گزارش گذشته از مهلت</span> : `${n(r.submitted)} در انتظار بررسی`) : undefined} />
        </div>
        {p.learning && p.learning.courses ? (
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0">
              <div className="text-sm text-muted">آموزش</div>
              <div className="mt-1 font-semibold text-text-strong">{n(p.learning.completed)} از {n(p.learning.courses)} دوره تمام شد، {n(p.learning.done)} از {n(p.learning.lessons)} درس</div>
            </div>
            <div className="w-full sm:w-64"><Bar value={pct(p.learning.done, p.learning.lessons)} label="پیشرفت آموزش" /></div>
          </Card>
        ) : null}
        {rm && rm.phases.length ? (
          <Card className="divide-y divide-border">
            {rm.phases.map((ph, i) => (
              <div key={i} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-text-strong">{ph.title}</span>
                    <Badge tone={PHASE_TONE[ph.state]} dot>{ROADMAP_PHASE_STATE_LABELS[ph.state]}</Badge>
                  </div>
                  <div className="mt-0.5 text-[13px] text-muted">
                    {[ph.startsOn && ph.endsOn ? `${ymd(ph.startsOn)} تا ${ymd(ph.endsOn)}` : null, `اهداف ${n(ph.objectives.done)} از ${n(ph.objectives.total)}`, `نقاط عطف ${n(ph.milestones.done)} از ${n(ph.milestones.total)}`].filter(Boolean).join('، ')}
                  </div>
                </div>
                <div className="w-full sm:w-48"><Bar value={pct(ph.objectives.done + ph.milestones.done, ph.objectives.total + ph.milestones.total)} label={`پیشرفت ${ph.title}`} /></div>
              </div>
            ))}
          </Card>
        ) : null}
      </Section>

      <Section title="نتیجه‌ها و بازخوردها" icon={<GraduationCap aria-hidden />} lead="نتیجه‌هایی که برای شرکت منتشر شده است. امتیازها و یادداشت‌های داخلی ارزیابان نمایش داده نمی‌شود.">
        <div className="grid gap-4 lg:grid-cols-2">
          {p.graduation ? (
            <Card className="p-5 md:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">جمع‌بندی پایانی برنامه</h3>
                <Badge tone="success" dot>فارغ‌التحصیل</Badge>
              </div>
              <p className="mt-1 text-[13px] text-muted">{formatJalaliDateTime(new Date(p.graduation.at))}، تیم شتاب‌دهنده</p>
              <p className="mt-3 whitespace-pre-line leading-8">{p.graduation.summary}</p>
            </Card>
          ) : null}
          {p.decision ? (
            <Card className="p-5 md:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">نتیجه‌ی پذیرش</h3>
                <Badge tone={OUTCOME_TONE[p.decision.outcome]} dot>{COUNCIL_OUTCOME_LABELS[p.decision.outcome]}</Badge>
              </div>
              <p className="mt-1 text-[13px] text-muted">اعلام شده {day(p.decision.announcedAt)}</p>
              <p className="mt-3 whitespace-pre-line leading-8">{p.decision.message}</p>
            </Card>
          ) : null}
          {!p.graduation && !p.decision ? (
            <Card className="lg:col-span-2"><StatePanel icon={<GraduationCap aria-hidden />} title="هنوز نتیجه‌ای منتشر نشده است" description="نتیجه‌ی ارزیابی‌هایی که برای شرکت منتشر می‌شود و جمع‌بندی پایانی برنامه این‌جا می‌آید." /></Card>
          ) : null}
        </div>
      </Section>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <Section title="مسیر برنامه" icon={<History aria-hidden />}>
          <Card className="p-5">
            {p.history.length ? (
              <ol>
                {p.history.map((h, i) => (
                  <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < p.history.length - 1 ? <span className="absolute start-[5px] top-4 h-full w-px bg-border" aria-hidden /> : null}
                    <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 ${i === 0 ? 'border-primary bg-primary' : 'border-border bg-surface'}`} aria-hidden />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text-strong">{h.label}</div>
                      <div className="text-xs text-muted">{formatJalaliDateTime(new Date(h.at))}</div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">هنوز تغییری ثبت نشده است.</p>
            )}
          </Card>
        </Section>
        <Section title="بایگانی و سوابق" icon={<Archive aria-hidden />}>
          <div className="grid gap-3 sm:grid-cols-2">
            {archive.map((a) => (
              <Link key={a.href} href={a.href} className="group rounded-card border border-border bg-surface p-4 transition-colors hover:bg-surface-2/60">
                <div className="flex items-center gap-2 font-medium text-text-strong [&_svg]:size-5 [&_svg]:text-muted">{a.icon}{a.title}</div>
                <p className="mt-1 text-[13px] leading-6 text-muted">{a.text}</p>
              </Link>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
