'use client';

import { MENTORSHIP_LIMITS, type MentorCard, type MentorProfileView, type MentorshipRequestView } from '@radar/contracts';
import { Alert, Button, Card, Checkbox, Field, Input, Select, Textarea } from '@radar/ui';
import { LoaderCircle, Save, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { MENTORSHIP_API, requestHref } from './paths';

function useSubmit<T>() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    setErrors({});
    setError('');
    try {
      return await fn();
    } catch (x) {
      const e = x as ClientApiError;
      setErrors(e.fields ?? {});
      if (!e.fields) setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { errors, error, busy, run };
}

const COACH_PICK = '';

/** Company › ask a mentor of the program, or ask the coaches to recommend one (Company §13.5 D). */
export function RequestForm({ mentors, preset }: { mentors: MentorCard[]; preset?: string }) {
  const router = useRouter();
  const [mentorId, setMentorId] = useState(mentors.some((m) => m.id === preset) ? preset! : COACH_PICK);
  const [topic, setTopic] = useState('');
  const [need, setNeed] = useState('');
  const { errors, error, busy, run } = useSubmit<MentorshipRequestView>();
  const open = mentors.filter((m) => m.profile?.available !== false);
  // «درخواست از این منتور» on a card picks that mentor without clearing what was typed.
  useEffect(() => {
    if (preset && mentors.some((m) => m.id === preset)) setMentorId(preset);
  }, [preset, mentors]);
  return (
    <Card id="request" className="scroll-mt-24 space-y-4 p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">درخواست منتورینگ</h2>
        <p className="mt-1 text-sm leading-7 text-muted">نیاز خود را بنویسید و منتور را انتخاب کنید، یا بخواهید کوچ‌ها منتور مناسب را پیشنهاد دهند. منتور یا کوچ برنامه درخواست را بررسی می‌کند.</p>
      </div>
      {error ? <Alert tone="danger" title={error} /> : null}
      <Field id="req-mentor" label="منتور" error={errors.mentorId}>
        <Select id="req-mentor" value={mentorId} onChange={(e) => setMentorId(e.target.value)}>
          <option value={COACH_PICK}>کوچ‌ها منتور مناسب را پیشنهاد دهند</option>
          {open.map((m) => <option key={m.id} value={m.id}>{m.profile ? `${m.name}، ${m.profile.headline}` : m.name}</option>)}
        </Select>
      </Field>
      <Field id="req-topic" label="موضوع" required error={errors.topic} hint="مثلاً «ورود به بازار امارات» یا «قیمت‌گذاری صادراتی».">
        <Input id="req-topic" value={topic} maxLength={MENTORSHIP_LIMITS.topicMax} onChange={(e) => setTopic(e.target.value)} />
      </Field>
      <Field id="req-need" label="شرح نیاز" required error={errors.need} hint="چه مسئله‌ای دارید و از منتور چه انتظاری دارید؟">
        <Textarea id="req-need" rows={5} value={need} maxLength={MENTORSHIP_LIMITS.textMax} onChange={(e) => setNeed(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button
          onClick={async () => {
            const r = await run(() => api<MentorshipRequestView>(`${MENTORSHIP_API.company}/requests`, { method: 'POST', body: { mentorId: mentorId || null, topic, need } }));
            if (r) router.push(requestHref('company', r.id));
          }}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />} ارسال درخواست
        </Button>
      </div>
    </Card>
  );
}

/** Mentor › professional profile (Mentor §4): expertise, background, languages; shown in the mentor directory. */
export function ProfileForm({ initial, role = 'mentor' }: { initial: MentorProfileView | null; role?: 'mentor' | 'coach' }) {
  const router = useRouter();
  const [d, setD] = useState({
    headline: initial?.headline ?? '',
    bio: initial?.bio ?? '',
    expertise: (initial?.expertise ?? []).join('، '),
    background: initial?.background ?? '',
    experienceYears: initial?.experienceYears === null || initial?.experienceYears === undefined ? '' : String(initial.experienceYears),
    languages: (initial?.languages ?? []).join('، '),
    available: initial?.available ?? true,
  });
  const [saved, setSaved] = useState(false);
  const { errors, error, busy, run } = useSubmit<MentorProfileView>();
  const list = (v: string) => v.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean);
  const set = (p: Partial<typeof d>) => {
    setD((x) => ({ ...x, ...p }));
    setSaved(false);
  };
  return (
    <Card className="space-y-5 p-5 md:p-6">
      {error ? <Alert tone="danger" title={error} /> : null}
      {saved ? <Alert tone="success" title="پروفایل ذخیره شد" /> : null}
      <Field id="mp-headline" label="عنوان حرفه‌ای" required error={errors.headline} hint={role === 'mentor' ? 'یک خط، مثلاً «مشاور صادرات به کشورهای حاشیه‌ی خلیج فارس».' : 'یک خط، مثلاً «کوچ توسعه‌ی صادرات و بازار».'}>
        <Input id="mp-headline" value={d.headline} maxLength={MENTORSHIP_LIMITS.headlineMax} onChange={(e) => set({ headline: e.target.value })} />
      </Field>
      <Field id="mp-expertise" label={role === 'mentor' ? 'حوزه‌های تخصص و مشاوره' : 'حوزه‌های تخصص'} required error={errors.expertise} hint="با ویرگول جدا کنید؛ حداکثر ۱۲ مورد.">
        <Input id="mp-expertise" value={d.expertise} onChange={(e) => set({ expertise: e.target.value })} />
      </Field>
      <Field id="mp-bio" label="معرفی کوتاه" optional error={errors.bio}>
        <Textarea id="mp-bio" rows={4} value={d.bio} maxLength={MENTORSHIP_LIMITS.textMax} onChange={(e) => set({ bio: e.target.value })} />
      </Field>
      <Field id="mp-background" label="سابقه‌ی حرفه‌ای" optional error={errors.background}>
        <Textarea id="mp-background" rows={4} value={d.background} maxLength={MENTORSHIP_LIMITS.textMax} onChange={(e) => set({ background: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="mp-years" label="سال‌های تجربه" optional error={errors.experienceYears}>
          <Input id="mp-years" inputMode="numeric" dir="ltr" className="text-start" value={d.experienceYears} onChange={(e) => set({ experienceYears: e.target.value.replace(/[^\d۰-۹]/g, '') })} />
        </Field>
        <Field id="mp-languages" label="زبان‌ها" optional error={errors.languages} hint="با ویرگول جدا کنید.">
          <Input id="mp-languages" value={d.languages} onChange={(e) => set({ languages: e.target.value })} />
        </Field>
      </div>
      {role === 'mentor' ? <Checkbox label="درخواست منتورینگ تازه می‌پذیرم (در فهرست منتورها نشان داده می‌شوم)" checked={d.available} onChange={(e) => set({ available: e.target.checked })} /> : null}
      <div className="flex justify-end">
        <Button
          onClick={async () => {
            const years = d.experienceYears.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
            const r = await run(() => api<MentorProfileView>(role === 'mentor' ? `${MENTORSHIP_API.mentor}/profile` : '/coach/conversations/profile', { method: 'PUT', body: { headline: d.headline, bio: d.bio, expertise: list(d.expertise), background: d.background, experienceYears: years ? Number(years) : null, languages: list(d.languages), available: d.available } }));
            if (r) {
              setSaved(true);
              router.refresh();
            }
          }}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Save aria-hidden />} ذخیره‌ی پروفایل
        </Button>
      </div>
    </Card>
  );
}

/** Coach › recommend a mentor to a participant company (Coach §3.5 B). */
export function RecommendForm({ companies, mentors, preset }: { companies: { id: string; name: string; programId: string }[]; mentors: MentorCard[]; preset?: string }) {
  const router = useRouter();
  const [d, setD] = useState({ companyId: '', mentorId: mentors.some((m) => m.id === preset) ? preset! : '', topic: '', need: '', note: '' });
  const { errors, error, busy, run } = useSubmit<MentorshipRequestView>();
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  return (
    <Card className="space-y-4 p-5 md:p-6">
      {error ? <Alert tone="danger" title={error} /> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="rc-company" label="شرکت" required error={errors.companyId}>
          <Select id="rc-company" value={d.companyId} onChange={(e) => set({ companyId: e.target.value })}>
            <option value="">انتخاب کنید</option>
            {companies.map((c) => <option key={`${c.id}-${c.programId}`} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field id="rc-mentor" label="منتور پیشنهادی" required error={errors.mentorId}>
          <Select id="rc-mentor" value={d.mentorId} onChange={(e) => set({ mentorId: e.target.value })}>
            <option value="">انتخاب کنید</option>
            {mentors.map((m) => <option key={m.id} value={m.id}>{m.profile ? `${m.name}، ${m.profile.headline}` : m.name}</option>)}
          </Select>
        </Field>
      </div>
      <Field id="rc-topic" label="موضوع" required error={errors.topic}>
        <Input id="rc-topic" value={d.topic} maxLength={MENTORSHIP_LIMITS.topicMax} onChange={(e) => set({ topic: e.target.value })} />
      </Field>
      <Field id="rc-need" label="نیاز شرکت" required error={errors.need}>
        <Textarea id="rc-need" rows={4} value={d.need} maxLength={MENTORSHIP_LIMITS.textMax} onChange={(e) => set({ need: e.target.value })} />
      </Field>
      <Field id="rc-note" label="چرا این منتور؟" optional error={errors.note}>
        <Textarea id="rc-note" rows={2} value={d.note} maxLength={MENTORSHIP_LIMITS.reasonMax} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      <div className="flex justify-end">
        <Button
          onClick={async () => {
            const r = await run(() => api<MentorshipRequestView>(`${MENTORSHIP_API.coach}/recommendations`, { method: 'POST', body: { ...d, companyId: d.companyId || undefined, mentorId: d.mentorId || undefined, topic: d.topic || undefined, need: d.need || undefined } }));
            if (r) router.push(requestHref('coach', r.id));
          }}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />} ثبت پیشنهاد
        </Button>
      </div>
    </Card>
  );
}
