'use client';

import { Field, Select } from '@radar/ui';
import { useRouter } from 'next/navigation';
import { notificationHistoryHref } from './paths';

export function HistoryFilter({ types, value }: { types: { type: string; label: string }[]; value: string }) {
  const router = useRouter();
  return (
    <div className="max-w-sm">
      <Field id="nh-type" label="نوع رخداد">
        <Select id="nh-type" value={value} onChange={(e) => router.push(notificationHistoryHref({ type: e.target.value || undefined }))}>
          <option value="">همه‌ی رخدادها</option>
          {types.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
        </Select>
      </Field>
    </div>
  );
}
