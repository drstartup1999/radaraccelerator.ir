import { COUNCIL_MEMBER_STATE_LABELS, PROJECT_EVALUATION_STATUS_LABELS, type ProjectEvaluationRow } from '@radar/contracts';
import { Avatar, Badge, buttonVariants, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, Flag } from 'lucide-react';
import Link from 'next/link';
import { scoreText } from '@/components/coach/bits';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { adminEvaluationHref, coachEvaluationHref, councilProjectHref } from './paths';

export type EvaluationViewer = 'council' | 'coach' | 'admin';
const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const n = (v: number) => toPersianDigits(String(v));

export function hrefOf(viewer: EvaluationViewer, r: Pick<ProjectEvaluationRow, 'id' | 'programId' | 'company'>): string {
  return viewer === 'council' ? councilProjectHref(r.id) : viewer === 'coach' ? coachEvaluationHref(r.company.id, r.id) : adminEvaluationHref(r.programId, r.id);
}

/** What the request is about, under its main line: the project, and the milestone when it is named differently. */
function subline(r: ProjectEvaluationRow, showCompany: boolean): string {
  const milestone = r.milestone && r.milestone.title !== r.title ? `نقطه‌ی عطف: ${r.milestone.title}` : r.milestone ? 'نقطه‌ی عطف' : 'پروژه‌ی تعریف‌شده‌ی کوچ';
  return showCompany ? (r.milestone && r.milestone.title !== r.title ? `${r.title}، ${milestone}` : r.title) : milestone;
}

/** Status of one request in words, with a dot; colour never carries it alone. */
export function EvaluationStatus({ r, viewer }: { r: ProjectEvaluationRow; viewer: EvaluationViewer }) {
  if (r.status === 'completed') return <Badge tone="success" dot>{PROJECT_EVALUATION_STATUS_LABELS.completed}</Badge>;
  if (r.status === 'cancelled') return <Badge tone="neutral" dot>{PROJECT_EVALUATION_STATUS_LABELS.cancelled}</Badge>;
  return (
    <div className="space-y-1">
      {viewer === 'council' && r.you ? (
        <Badge tone={r.you === 'submitted' ? 'success' : r.you === 'draft' ? 'primary' : 'warning'} dot>
          {r.you === 'not_started' ? 'منتظر ارزیابی شما' : `شما: ${COUNCIL_MEMBER_STATE_LABELS[r.you]}`}
        </Badge>
      ) : (
        <Badge tone="primary" dot>{PROJECT_EVALUATION_STATUS_LABELS.open}</Badge>
      )}
      <div className="text-[12.5px] text-muted tabular">{n(r.submitted)} از {n(r.members)} عضو ثبت کرده‌اند</div>
    </div>
  );
}

/** Requests for project evaluation as a table on wide screens and cards on phones (Council §3.3 list). */
export function EvaluationList({ rows, viewer, label, showCompany = true, compact = false }: { rows: ProjectEvaluationRow[]; viewer: EvaluationViewer; label: string; showCompany?: boolean; compact?: boolean }) {
  return (
    <>
      <div className={compact ? 'hidden' : 'hidden md:block'}>
        <Table aria-label={label}>
          <THead>
            <tr>
              <TH>{showCompany ? 'شرکت و پروژه' : 'پروژه یا نقطه‌ی عطف'}</TH>
              <TH>درخواست کوچ</TH>
              <TH>وضعیت</TH>
              <TH>امتیاز کل</TH>
              <TH><span className="sr-only">پرونده</span></TH>
            </tr>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id} className="align-middle hover:bg-surface-2/60">
                <TD>
                  <div className="flex items-center gap-3">
                    {showCompany ? <Avatar name={r.company.name} size={36} /> : null}
                    <div className="min-w-0">
                      <Link href={hrefOf(viewer, r)} className="font-medium text-text-strong hover:underline">{showCompany ? r.company.name : r.title}</Link>
                      <div className="flex items-center gap-1 text-[13px] text-muted">
                        {r.milestone ? <Flag className="size-3.5 shrink-0" aria-label="نقطه‌ی عطف" /> : null}
                        <span className="min-w-0 break-words">{subline(r, showCompany)}</span>
                      </div>
                    </div>
                  </div>
                </TD>
                <TD className="whitespace-nowrap">
                  <div className="text-text">{r.requestedBy?.fullName ?? '—'}</div>
                  <div className="text-[13px] text-muted">{day(r.requestedAt)}</div>
                </TD>
                <TD><EvaluationStatus r={r} viewer={viewer} /></TD>
                <TD className="whitespace-nowrap font-semibold tabular text-text-strong">{r.status === 'completed' ? scoreText(r.score, r.scale) : '—'}</TD>
                <TD>
                  <Link href={hrefOf(viewer, r)} className={buttonVariants({ variant: viewer === 'council' && r.status === 'open' && r.you !== 'submitted' ? 'primary' : 'secondary', size: 'sm' })} aria-label={`پرونده‌ی ${r.title}`}>
                    پرونده <ChevronLeft className="size-4" aria-hidden />
                  </Link>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className={compact ? 'divide-y divide-border' : 'divide-y divide-border md:hidden'} aria-label={label}>
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={hrefOf(viewer, r)} className="flex items-start gap-3 px-4 py-4 hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-text-strong">{showCompany ? r.company.name : r.title}</div>
                <div className="text-[13px] text-muted">{[subline(r, showCompany), day(r.requestedAt)].join('، ')}</div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <EvaluationStatus r={r} viewer={viewer} />
                  {r.status === 'completed' ? <span className="font-semibold tabular text-text-strong">{scoreText(r.score, r.scale)}</span> : null}
                </div>
              </div>
              <ChevronLeft className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
