import { FORM_PURPOSE_LABELS, FORM_TEMPLATE_STATUS_LABELS, type FormPurpose, type FormTemplateRow, type FormTemplateStatus } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { formatNumber } from '@/lib/format';

export const REPORTS_BASE = '/admin/reports';
export const TEMPLATES_BASE = '/admin/reports/templates';
export const templateHref = (id: string) => `${TEMPLATES_BASE}/${id}`;
export const versionHref = (id: string, n: number) => `${TEMPLATES_BASE}/${id}/versions/${n}`;

export function PurposeBadge({ purpose }: { purpose: FormPurpose }) {
  return <Badge tone="neutral" className="whitespace-nowrap">{FORM_PURPOSE_LABELS[purpose]}</Badge>;
}

export function TemplateStatusBadge({ status }: { status: FormTemplateStatus }) {
  return <Badge dot tone={status === 'active' ? 'success' : 'warning'} className="whitespace-nowrap">{FORM_TEMPLATE_STATUS_LABELS[status]}</Badge>;
}

/** «نسخه‌ی ۲» plus whether the draft has moved on since; «منتشر نشده» before the first version. */
export function VersionBadge({ t }: { t: Pick<FormTemplateRow, 'latestVersion' | 'unpublishedChanges'> }) {
  if (t.latestVersion === null) return <Badge tone="neutral" className="whitespace-nowrap">منتشر نشده</Badge>;
  return (
    <Badge tone={t.unpublishedChanges ? 'accent' : 'primary'} className="whitespace-nowrap">
      نسخه‌ی {formatNumber(t.latestVersion)}
      {t.unpublishedChanges ? '، تغییر منتشرنشده' : ''}
    </Badge>
  );
}
