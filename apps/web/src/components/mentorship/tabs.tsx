import { cn } from '@radar/ui';
import Link from 'next/link';

type Tab = { key: string; label: string; href: string };

function Tabs({ label, tabs, active }: { label: string; tabs: readonly Tab[]; active: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Company › Communication & mentoring. Mentors are for participants; applicants and graduates see meetings and requests. */
export function CommunicationTabs({ active, mentors = true }: { active: 'calendar' | 'records' | 'coach' | 'mentors' | 'mentorship' | 'partners' | 'announcements'; mentors?: boolean }) {
  const tabs = [
    { key: 'calendar', label: 'جلسات و تقویم', href: '/workspace/communication' },
    { key: 'records', label: 'صورت‌جلسه‌ها و اقدام‌ها', href: '/workspace/communication/records' },
    { key: 'coach', label: 'کوچ و گفت‌وگو', href: '/workspace/communication/coach' },
    ...(mentors ? [{ key: 'mentors', label: 'منتورها', href: '/workspace/communication/mentors' }] : []),
    { key: 'mentorship', label: 'درخواست‌های منتورینگ', href: '/workspace/communication/mentorship' },
    // Partners are service providers, never mentors (Company §13.5); applicants and graduates see their earlier requests there.
    { key: 'partners', label: 'شرکا و خدمات', href: '/workspace/communication/partners' },
    // Messages and announcements from the accelerator team (Company §13.5 G; P-71).
    { key: 'announcements', label: 'اطلاعیه‌ها', href: '/workspace/communication/announcements' },
  ];
  return <Tabs label="بخش‌های ارتباطات و منتورینگ" tabs={tabs} active={active} />;
}

/** Mentor › Mentorship & sessions. */
export function MentorSessionsTabs({ active }: { active: 'calendar' | 'requests' }) {
  return (
    <Tabs
      label="بخش‌های منتورینگ و جلسات"
      tabs={[
        { key: 'calendar', label: 'تقویم جلسات', href: '/mentor/sessions' },
        { key: 'requests', label: 'درخواست‌های منتورینگ', href: '/mentor/sessions/requests' },
      ]}
      active={active}
    />
  );
}

/** Coach › Meetings & coordination. */
export function CoachMeetingsTabs({ active, awaiting }: { active: 'calendar' | 'records' | 'messages' | 'mentorship' | 'mentors'; awaiting?: number }) {
  return (
    <Tabs
      label="بخش‌های جلسات و هماهنگی"
      tabs={[
        { key: 'calendar', label: 'تقویم', href: '/coach/meetings' },
        { key: 'records', label: 'صورت‌جلسه‌ها', href: '/coach/meetings/records' },
        { key: 'messages', label: awaiting ? `گفت‌وگو با شرکت‌ها (${awaiting.toLocaleString('fa-IR')})` : 'گفت‌وگو با شرکت‌ها', href: '/coach/meetings/messages' },
        { key: 'mentorship', label: 'هماهنگی منتورینگ', href: '/coach/meetings/mentorship' },
        { key: 'mentors', label: 'منتورها', href: '/coach/meetings/mentors' },
      ]}
      active={active}
    />
  );
}
