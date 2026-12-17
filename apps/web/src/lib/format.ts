/** Jalali by default, Asia/Tehran (decisions: dates stored UTC, shown Jalali). */
export function formatJalaliDate(date: Date, opts: Intl.DateTimeFormatOptions = { dateStyle: 'full' }): string {
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', ...opts }).format(date);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('fa-IR').format(n);
}

/** Toman display for IRR-stored amounts. */
export function formatToman(irr: number): string {
  return `${formatNumber(Math.round(irr / 10))} تومان`;
}

export function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

/** Jalali date and time in Tehran, e.g. «۲۶ آذر ۱۴۰۵، ۱۴:۳۰». */
export function formatJalaliDateTime(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(date);
}

/** «امروز»، «دیروز»، «۳ روز پیش»، … then the Jalali date after a month. */
export function formatSince(date: Date, now = new Date()): string {
  const tz = { timeZone: 'Asia/Tehran' } as const;
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', tz).format(d);
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000);
  if (days <= 0) return 'امروز';
  if (days === 1) return 'دیروز';
  if (days < 30) return `${toPersianDigits(String(days))} روز پیش`;
  return formatJalaliDate(date, { dateStyle: 'medium' });
}

/** File sizes for people: «۸۴۰ کیلوبایت»، «۲٫۳ مگابایت». */
export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${formatNumber(Math.max(1, Math.round(n / 1024)))} کیلوبایت`;
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(n / (1024 * 1024))} مگابایت`;
}
