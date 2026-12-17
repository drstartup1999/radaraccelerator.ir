'use client';

import { JALALI_MONTHS, jalaliMonthLength, jalaliToYmd, tehranYmd, ymdToJalali } from '@radar/contracts';
import { cn, Select } from '@radar/ui';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toPersianDigits } from '@/lib/format';

/**
 * Jalali date entry as three selects (day, month, year): unambiguous, keyboard friendly and the same on
 * every browser, unlike the native date input which is Gregorian. Value is a Gregorian `YYYY-MM-DD` or ''.
 */
export function JalaliDateField({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  label,
}: {
  id: string;
  value: string;
  onChange: (ymd: string) => void;
  invalid?: boolean;
  describedBy?: string;
  label: string;
}) {
  const initial = value ? ymdToJalali(value) : null;
  const [jy, setJy] = useState(initial ? String(initial.jy) : '');
  const [jm, setJm] = useState(initial ? String(initial.jm) : '');
  const [jd, setJd] = useState(initial ? String(initial.jd) : '');

  // Keep in step when the parent changes the value itself (not when it echoes what we sent).
  const emitted = useRef(value);
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    const j = value ? ymdToJalali(value) : null;
    setJy(j ? String(j.jy) : '');
    setJm(j ? String(j.jm) : '');
    setJd(j ? String(j.jd) : '');
  }, [value]);

  const thisYear = ymdToJalali(tehranYmd(new Date())).jy;
  const years = Array.from({ length: 6 }, (_, i) => thisYear - 1 + i);
  if (initial && !years.includes(initial.jy)) years.unshift(initial.jy);
  const days = jy && jm ? jalaliMonthLength(Number(jy), Number(jm)) : 31;

  function update(next: { jy?: string; jm?: string; jd?: string }) {
    const y = next.jy ?? jy;
    const m = next.jm ?? jm;
    let d = next.jd ?? jd;
    if (y && m && d && Number(d) > jalaliMonthLength(Number(y), Number(m))) d = String(jalaliMonthLength(Number(y), Number(m)));
    setJy(y);
    setJm(m);
    setJd(d);
    const next_ = y && m && d ? jalaliToYmd({ jy: Number(y), jm: Number(m), jd: Number(d) }) : '';
    emitted.current = next_;
    if (next_ !== value) onChange(next_);
  }

  const cls = cn(invalid && 'border-danger');
  const any = jy || jm || jd;
  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy} className="flex items-center gap-2">
      <div className="w-[72px] shrink-0 sm:w-[84px]">
      <Select id={id} aria-label={`روز ${label}`} value={jd} onChange={(e) => update({ jd: e.target.value })} className={cn('w-full ps-3 pe-8', cls)} aria-invalid={invalid || undefined}>
        <option value="">روز</option>
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{toPersianDigits(String(d))}</option>)}
      </Select>
      </div>
      <div className="min-w-0 flex-1">
      <Select aria-label={`ماه ${label}`} value={jm} onChange={(e) => update({ jm: e.target.value })} className={cn('w-full ps-3 pe-8', cls)} aria-invalid={invalid || undefined}>
        <option value="">ماه</option>
        {JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </Select>
      </div>
      <div className="w-[84px] shrink-0 sm:w-[96px]">
      <Select aria-label={`سال ${label}`} value={jy} onChange={(e) => update({ jy: e.target.value })} className={cn('w-full ps-3 pe-8', cls)} aria-invalid={invalid || undefined}>
        <option value="">سال</option>
        {years.map((y) => <option key={y} value={y}>{toPersianDigits(String(y))}</option>)}
      </Select>
      </div>
      {any ? (
        <button type="button" onClick={() => update({ jy: '', jm: '', jd: '' })} className="grid size-11 shrink-0 place-items-center rounded-control -ms-1 text-muted hover:bg-surface-2 hover:text-text" aria-label={`پاک کردن ${label}`}>
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
