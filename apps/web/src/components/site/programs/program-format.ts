import type { PublicProgram } from '@radar/contracts';
import { formatJalaliDate } from '@/lib/format';

export const programDay = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });

export const programHref = (p: Pick<PublicProgram, 'path'>) => `/programs/${p.path}`;

/** The one status label a visitor sees; the open call outranks the stored status. */
export function programStatusLabel(p: PublicProgram): { label: string; tone: 'open' | 'ongoing' | 'upcoming' | 'completed' } {
  if (p.applicationOpen) return { label: 'در حال ثبت‌نام', tone: 'open' };
  if (p.status === 'ongoing') return { label: 'در حال برگزاری', tone: 'ongoing' };
  if (p.status === 'completed') return { label: 'برگزار شده', tone: 'completed' };
  return { label: 'به‌زودی', tone: 'upcoming' };
}
