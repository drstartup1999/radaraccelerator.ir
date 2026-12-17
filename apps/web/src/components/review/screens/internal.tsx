import { ArrowLeft, CalendarDays, ClipboardCheck, EyeOff, FileText, Lock, NotebookPen, Plus, Video } from 'lucide-react';
import { Alert, Avatar, Badge, Button, buttonVariants, Card, cn, Field, PhaseBar, StatTile, Table, TBody, TD, TH, THead, TR, Tabs, Textarea } from '@radar/ui';
import { SampleNote, WorkspaceShell, type Go } from './shells';

export function CoachDashboardScreen({ go }: { go: Go }) {
  const pending = [
    { t: 'بازبینی گزارش ماهانه', c: 'شرکت نمونه ۱', tag: <Badge dot tone="warning">۲ روز تأخیر</Badge> },
    { t: 'امتیاز رزومه‌ی متقاضی', c: 'شرکت نمونه ۴', tag: <Badge dot tone="primary">پذیرش</Badge> },
    { t: 'تأیید درخواست منتورینگ', c: 'شرکت نمونه ۲', tag: <Badge dot>منتورینگ</Badge> },
    { t: 'بررسی شرایط پذیرش مشروط', c: 'شرکت نمونه ۵', tag: <Badge dot tone="primary">پذیرش</Badge> },
  ];
  const companies = [
    { n: 'شرکت نمونه ۱', p: 1, s: <Badge dot tone="warning">نیاز به توجه</Badge> },
    { n: 'شرکت نمونه ۲', p: 2, s: <Badge dot tone="success">طبق برنامه</Badge> },
    { n: 'شرکت نمونه ۳', p: 0, s: <Badge dot tone="success">طبق برنامه</Badge> },
  ];
  return (
    <WorkspaceShell go={go} workspace="coach" current="coach-dashboard" title="کارهای امروز" subtitle="کوچ نمونه · برنامه‌ی شتاب‌دهی نمونه ۱" actions={<><Button variant="secondary"><CalendarDays aria-hidden /> جلسه‌ی جدید</Button><Button><Plus aria-hidden /> وظیفه برای شرکت</Button></>}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile label="شرکت‌های تگ‌شده به شما" value="۸" />
          <StatTile label="کارهای در انتظار" value="۴" hint="۱ مورد با تأخیر" />
          <StatTile label="ارزیابی‌های پذیرش" value="۳" hint="مهلت: پنجشنبه" />
          <StatTile label="جلسات این هفته" value="۵" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card className="min-w-0">
            <h2 className="border-b border-border px-5 py-4 text-lg font-semibold">کارهای در انتظار شما</h2>
            <ul className="divide-y divide-border">
              {pending.map((p) => (
                <li key={p.t} className="flex items-center gap-4 px-5 py-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-surface-2 text-muted"><ClipboardCheck className="size-5" aria-hidden /></span>
                  <div className="min-w-0 flex-1"><div className="truncate font-medium text-text-strong">{p.t}</div><div className="text-sm text-muted">{p.c}</div></div>
                  {p.tag}
                  <ArrowLeft className="size-4 text-muted" aria-hidden />
                </li>
              ))}
            </ul>
          </Card>
          <div className="min-w-0 space-y-6">
            <Card className="p-5">
              <h2 className="text-lg font-semibold">جلسات امروز</h2>
              <ul className="mt-4 space-y-4">
                {[['۱۰:۰۰', 'کوچینگ · شرکت نمونه ۱'], ['۱۴:۳۰', 'مصاحبه‌ی اولیه · شرکت نمونه ۴']].map(([t, d]) => (
                  <li key={t} className="flex items-center gap-3">
                    <span className="w-14 shrink-0 text-center font-bold tabular text-text-strong">{t}</span>
                    <span className="min-w-0 flex-1 truncate border-s-2 border-primary ps-3 text-[15px]">{d}</span>
                    <Button size="icon" variant="ghost" aria-label="پیوستن به جلسه"><Video aria-hidden /></Button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-2"><NotebookPen className="size-5 text-muted" aria-hidden /><h2 className="text-lg font-semibold">یادداشت سریع</h2></div>
              <p className="mt-1 text-xs text-muted">فقط خودتان می‌بینید.</p>
              <Textarea aria-label="یادداشت سریع" className="mt-3 min-h-24" defaultValue="پیگیری کاتالوگ انگلیسی شرکت نمونه ۱ تا دوشنبه." />
            </Card>
          </div>
        </div>
        <Card className="p-2">
          <div className="flex items-center justify-between px-3 pb-2 pt-3"><h2 className="text-lg font-semibold">شرکت‌های شما</h2><SampleNote /></div>
          <Table>
            <THead><tr><TH>شرکت</TH><TH className="w-[38%]">پیشرفت فاز</TH><TH>وضعیت</TH><TH /></tr></THead>
            <TBody>
              {companies.map((c) => (
                <TR key={c.n}>
                  <TD><div className="flex items-center gap-3"><Avatar name={c.n} size={32} /><span className="font-medium text-text-strong">{c.n}</span></div></TD>
                  <TD><PhaseBar steps={['آمادگی', 'بازار هدف', 'ورود', 'توسعه']} current={c.p} /></TD>
                  <TD>{c.s}</TD>
                  <TD className="text-end"><span className="text-sm text-link">پرونده</span></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      </div>
    </WorkspaceShell>
  );
}

const SCALE = [1, 2, 3, 4, 5];

function ScoreRow({ name, hint, value }: { name: string; hint: string; value: number | null }) {
  return (
    <fieldset className="grid gap-3 border-b border-border py-5 last:border-b-0 md:grid-cols-[1fr_auto] md:items-center">
      <div>
        <legend className="font-semibold text-text-strong">{name}</legend>
        <p className="mt-0.5 text-sm text-muted">{hint}</p>
      </div>
      <div className="flex gap-1.5" role="radiogroup" aria-label={name}>
        {SCALE.map((n) => (
          <label key={n} className={cn('flex size-11 cursor-pointer items-center justify-center rounded-control border text-[15px] font-semibold tabular transition-colors', value === n ? 'border-primary bg-primary text-black' : 'border-border-strong bg-surface hover:bg-surface-2')}>
            <input type="radio" name={name} className="sr-only" defaultChecked={value === n} />
            {n.toLocaleString('fa-IR')}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MentorEvaluationScreen({ go }: { go: Go }) {
  return (
    <WorkspaceShell go={go} workspace="mentor" current="mentor-evaluation" title="ارزیابی دانش کسب‌وکار" subtitle="شرکت نمونه ۴ · متقاضی برنامه‌ی شتاب‌دهی نمونه ۱" actions={<><Button variant="secondary">ذخیره‌ی پیش‌نویس</Button><Button>ثبت ارزیابی</Button></>}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          <Alert tone="info" icon={<EyeOff />} title="این ارزیابی به شرکت نمایش داده نمی‌شود">امتیازها و یادداشت‌ها فقط برای کوچ، شورا و مدیر قابل مشاهده است.</Alert>
          <Card className="px-6 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
              <h2 className="text-lg font-semibold">معیارها</h2>
              <span className="flex items-center gap-2 text-sm text-muted">مقیاس ۱ تا ۵ · فرم نسخه‌ی ۲ <SampleNote /></span>
            </div>
            <ScoreRow name="شناخت بازار هدف" hint="[جای‌گذار] توضیح معیار از فرم‌ساز" value={4} />
            <ScoreRow name="مدل قیمت‌گذاری صادراتی" hint="[جای‌گذار] توضیح معیار از فرم‌ساز" value={3} />
            <ScoreRow name="آمادگی زنجیره‌ی تأمین" hint="[جای‌گذار] توضیح معیار از فرم‌ساز" value={null} />
            <ScoreRow name="توان تیم در مذاکره‌ی بین‌المللی" hint="[جای‌گذار] توضیح معیار از فرم‌ساز" value={null} />
          </Card>
          <Card className="p-6">
            <Field id="m-note" label="جمع‌بندی ارزیاب" hint="برای کوچ و شورا؛ به شرکت نمایش داده نمی‌شود.">
              <Textarea id="m-note" aria-describedby="m-note-hint" />
            </Field>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-3"><Avatar name="شرکت نمونه" size={44} /><div><div className="font-semibold text-text-strong">شرکت نمونه ۴</div><div className="text-sm text-muted">شیرآلات ساختمانی</div></div></div>
            <dl className="mt-4 space-y-2.5 text-sm">
              {[['مرحله', 'ارزیابی‌های تخصصی'], ['کوچ', 'کوچ نمونه'], ['جلسه', 'دوشنبه ۸ دی، ۱۱:۰۰']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="font-medium text-text-strong">{v}</dd></div>
              ))}
            </dl>
            <span className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'mt-4 w-full')}><FileText aria-hidden /> مشاهده‌ی درخواست</span>
          </Card>
          <Card className="p-5">
            <div className="text-sm text-muted">پیشرفت این فرم</div>
            <div className="mt-2 text-2xl font-bold tabular">۲ از ۴ معیار</div>
            <p className="mt-2 text-[13px] text-muted">برای ثبت، همه‌ی معیارها لازم است.</p>
          </Card>
        </div>
      </div>
    </WorkspaceShell>
  );
}

export function CouncilApplicantScreen({ go }: { go: Go }) {
  const evals = [
    { s: 'بررسی رزومه', by: 'کوچ نمونه', r: <Badge dot tone="success">ثبت شد</Badge> },
    { s: 'مصاحبه‌ی اولیه', by: 'کوچ نمونه', r: <Badge dot tone="success">ثبت شد</Badge> },
    { s: 'ارزیابی زبان', by: 'ارزیاب نمونه', r: <Badge dot tone="success">ثبت شد</Badge> },
    { s: 'ارزیابی دانش کسب‌وکار', by: 'منتور نمونه', r: <Badge dot tone="success">ثبت شد</Badge> },
    { s: 'ارزیابی روان‌شناختی', by: 'ارزیاب نمونه', r: <Badge>فقط برای زمینه، بدون امتیاز</Badge> },
  ];
  return (
    <WorkspaceShell go={go} workspace="council" current="council-applicant" title="پرونده‌ی شرکت نمونه ۴" subtitle="پذیرش · برنامه‌ی شتاب‌دهی نمونه ۱ · مصاحبه‌ی شورا: سه‌شنبه ۹ دی">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <Tabs
            items={[
              {
                key: 'evals',
                label: 'ارزیابی‌های قبلی',
                content: (
                  <Card className="p-2">
                    <Table>
                      <THead><tr><TH>مرحله</TH><TH>ارزیاب</TH><TH>وضعیت</TH><TH /></tr></THead>
                      <TBody>
                        {evals.map((e) => (
                          <TR key={e.s}><TD className="font-medium text-text-strong">{e.s}</TD><TD className="text-muted">{e.by}</TD><TD>{e.r}</TD><TD className="text-end text-sm text-link">جزئیات</TD></TR>
                        ))}
                      </TBody>
                    </Table>
                  </Card>
                ),
              },
              { key: 'app', label: 'درخواست شرکت', content: <Card className="p-6 text-[15px] leading-8 text-muted">نسخه‌ی ارسال‌شده‌ی فرم درخواست (ثابت، ۱۲ آذر).</Card> },
              { key: 'docs', label: 'مدارک', count: 4, content: <Card className="p-6 text-[15px] text-muted">کاتالوگ، رزومه‌ی تیم، مجوزها.</Card> },
            ]}
          />
        </div>
        <Card className="h-fit overflow-hidden">
          <div className="border-b border-border bg-surface-2 px-5 py-4">
            <h2 className="font-semibold">امتیاز شما</h2>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted"><Lock className="size-3.5" aria-hidden /> هر عضو مستقل امتیاز می‌دهد؛ امتیاز دیگران دیده نمی‌شود.</p>
          </div>
          <div className="px-5">
            {['ظرفیت صادراتی', 'تیم و مدیریت', 'محصول و مزیت رقابتی', 'آمادگی مالی'].map((p, i) => (
              <div key={p} className="flex items-center justify-between gap-3 border-b border-border py-4 last:border-b-0">
                <span className="text-[15px]">{p}</span>
                <div className="flex gap-1" role="radiogroup" aria-label={p}>
                  {SCALE.map((n) => (
                    <span key={n} className={cn('flex size-9 items-center justify-center rounded-[8px] border text-sm font-semibold tabular', i < 2 && n === 4 - i ? 'border-primary bg-primary text-black' : 'border-border text-muted')}>{n.toLocaleString('fa-IR')}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-border p-5">
            <p className="mb-3 text-[13px] text-muted">نتیجه را سیستم از میانگین امتیازها و آستانه‌های تعریف‌شده محاسبه می‌کند. <SampleNote /></p>
            <Button className="w-full" disabled>ثبت امتیاز (۲ معیار مانده)</Button>
          </div>
        </Card>
      </div>
    </WorkspaceShell>
  );
}

