import { BACKUP_KIND_LABELS, BACKUP_STATUS_LABELS, RESTORE_STATUS_LABELS, type BackupRunView, type BackupStatus, type RestoreStatus } from '@radar/contracts';
import { Alert, Badge, Card, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { DatabaseBackup, Lock } from 'lucide-react';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatBytes, formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getBackupCenter } from '@/lib/server-api';
import { BackupNow, RestoreButton, ScheduleForm } from './backup-forms';
import { REPORTS_BASE } from './paths';

/** Admin › Reports & system management › Backup and recovery (Admin §10.4; 7.3e, P-67). */

const RUN_TONE: Record<BackupStatus, 'primary' | 'success' | 'danger' | 'neutral'> = { running: 'primary', succeeded: 'success', failed: 'danger', expired: 'neutral' };
const RESTORE_TONE: Record<RestoreStatus, 'primary' | 'success' | 'danger'> = { running: 'primary', succeeded: 'success', failed: 'danger' };
const when = (iso: string) => formatJalaliDateTime(new Date(iso));

function Summary({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-lg font-bold text-text-strong">{value}</div>
      {hint ? <div className="mt-0.5 text-[13px] text-muted">{hint}</div> : null}
    </Card>
  );
}

function Contents({ r }: { r: BackupRunView }) {
  if (r.status === 'failed') return <span className="text-[13px] text-danger">{r.error ?? 'ناموفق'}</span>;
  if (r.status === 'running') return <span className="text-muted">—</span>;
  return (
    <span className="text-[13px] text-muted">
      {`${formatNumber(r.tables)} جدول، ${formatNumber(r.rows)} ردیف، ${formatNumber(r.fileCount)} فایل`}
    </span>
  );
}

export async function BackupPage() {
  const { me } = await requireModule('admin', 'admin.reports');
  const back = <BackLink href={REPORTS_BASE}>گزارش‌ها و مدیریت سیستم</BackLink>;
  const head = (
    <div className="min-w-0">
      <h1 className="text-2xl font-bold md:text-[28px]">پشتیبان‌گیری و بازیابی</h1>
      <p className="mt-1 max-w-3xl text-muted">نسخه‌های پشتیبان از پایگاه داده و فایل‌ها، زمان‌بندی روزانه و بازیابی کنترل‌شده. فقط مدیرانی که مجوز جداگانه‌ی «پشتیبان‌گیری و بازیابی» دارند این‌جا را می‌بینند.</p>
    </div>
  );
  if (!me.adminPermissions.includes('backup.manage')) {
    return (
      <div className="space-y-6">
        {back}
        {head}
        <Card><StatePanel icon={<Lock aria-hidden />} title="این بخش مجوز جداگانه می‌خواهد" description="پشتیبان‌گیری و بازیابی فقط با مجوز «پشتیبان‌گیری و بازیابی» در دسترس است. از مدیر کل بخواهید آن را به نمایه‌ی شما بدهد." /></Card>
      </div>
    );
  }
  const data = await getBackupCenter().catch(() => null);
  if (!data) {
    return (
      <div className="space-y-6">
        {back}
        {head}
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">وضعیت پشتیبان‌ها بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      </div>
    );
  }
  const last = data.lastSuccess;
  // A slot that has already passed today runs at the scheduler's next check (every 10 minutes).
  const soon = !!data.nextRunAt && new Date(data.nextRunAt).getTime() <= Date.now() + 11 * 60_000;
  return (
    <div className="space-y-6">
      {back}
      {head}
      {data.busy ? <Alert tone="info" title={data.busy === 'restore' ? 'بازیابی در جریان است' : 'یک پشتیبان‌گیری در جریان است'}>تا پایان آن، پشتیبان‌گیری یا بازیابی تازه آغاز نمی‌شود.</Alert> : null}
      {!last ? <Alert tone="warning" title="هنوز هیچ نسخه‌ی پشتیبان موفقی نیست">یک پشتیبان دستی بگیرید یا منتظر اجرای زمان‌بندی بمانید.</Alert> : null}
      <div className="grid gap-4 md:grid-cols-3">
        <Summary label="آخرین پشتیبان موفق" value={last ? when(last.startedAt) : '—'} hint={last ? `${BACKUP_KIND_LABELS[last.kind]}، ${formatBytes(last.dbBytes + last.fileBytes)}` : undefined} />
        <Summary label="پشتیبان خودکار بعدی" value={data.nextRunAt ? (soon ? 'تا چند دقیقه‌ی دیگر' : when(data.nextRunAt)) : 'خاموش'} hint={data.settings.enabled ? 'روزانه، به وقت تهران' : 'زمان‌بندی روزانه خاموش است'} />
        <Summary label="نسخه‌های نگه‌داشته" value={`${formatNumber(data.storage.kept)} نسخه`} hint={`${formatBytes(data.storage.usedBytes)} در ${data.storage.label}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <BackupNow disabled={!!data.busy} />
        <ScheduleForm initial={data.settings} />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">سابقه‌ی پشتیبان‌ها</h2>
        <Card className="min-w-0 overflow-hidden p-0">
          {data.runs.length ? (
            <>
              <div className="hidden md:block">
                <Table aria-label="سابقه‌ی پشتیبان‌ها">
                  <THead>
                    <tr><TH>زمان</TH><TH>نوع</TH><TH>وضعیت</TH><TH>محتوا</TH><TH numeric>حجم</TH><TH><span className="sr-only">بازیابی</span></TH></tr>
                  </THead>
                  <TBody>
                    {data.runs.map((r) => (
                      <TR key={r.id} className="align-top">
                        <TD className="whitespace-nowrap">
                          <div>{when(r.startedAt)}</div>
                          <div className="text-[12.5px] text-muted">{[r.actor ?? 'خودکار', r.note].filter(Boolean).join(' · ')}</div>
                        </TD>
                        <TD className="whitespace-nowrap">{BACKUP_KIND_LABELS[r.kind]}</TD>
                        <TD><Badge tone={RUN_TONE[r.status]} dot>{BACKUP_STATUS_LABELS[r.status]}</Badge></TD>
                        <TD className="max-w-[320px]"><Contents r={r} /></TD>
                        <TD numeric className="whitespace-nowrap">{r.status === 'succeeded' || r.status === 'expired' ? formatBytes(r.dbBytes + r.fileBytes) : '—'}</TD>
                        <TD className="text-end">
                          {r.restorable ? <RestoreButton run={r} disabled={!!data.busy} /> : r.status === 'succeeded' && r.blockedReason ? <span className="text-[12.5px] text-muted">{r.blockedReason}</span> : null}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
              <ul className="divide-y divide-border md:hidden" aria-label="سابقه‌ی پشتیبان‌ها">
                {data.runs.map((r) => (
                  <li key={r.id} className="space-y-2 px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-text-strong">{when(r.startedAt)}</span>
                      <Badge tone={RUN_TONE[r.status]} dot>{BACKUP_STATUS_LABELS[r.status]}</Badge>
                    </div>
                    <div className="text-[13px] text-muted">{[BACKUP_KIND_LABELS[r.kind], r.actor ?? 'خودکار', r.status === 'succeeded' ? formatBytes(r.dbBytes + r.fileBytes) : null].filter(Boolean).join(' · ')}</div>
                    <Contents r={r} />
                    {r.restorable ? <div><RestoreButton run={r} disabled={!!data.busy} /></div> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <StatePanel className="py-12" icon={<DatabaseBackup aria-hidden />} title="هنوز پشتیبانی گرفته نشده است" description="اولین نسخه را با «پشتیبان‌گیری» بسازید." />
          )}
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">سابقه‌ی بازیابی‌ها</h2>
        <Card className="min-w-0 overflow-hidden p-0">
          {data.restores.length ? (
            <ul className="divide-y divide-border">
              {data.restores.map((x) => (
                <li key={x.id} className="space-y-1 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-text-strong">{`بازیابی نسخه‌ی ${when(x.backup.startedAt)}`}</span>
                    <Badge tone={RESTORE_TONE[x.status]} dot>{RESTORE_STATUS_LABELS[x.status]}</Badge>
                  </div>
                  <div className="text-[13px] text-muted">{`${when(x.startedAt)} · ${x.actor ?? '—'}${x.filesRestored ? ` · ${formatNumber(x.filesRestored)} فایل برگردانده شد` : ''}`}</div>
                  <p className="text-sm">{x.note}</p>
                  {x.error ? <p className="text-[13px] text-danger">{x.error}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-muted">تا امروز بازیابی‌ای انجام نشده است.</p>
          )}
        </Card>
      </section>
    </div>
  );
}
