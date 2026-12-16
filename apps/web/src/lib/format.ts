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
