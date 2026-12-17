import type { NavIcon } from '@radar/contracts';

/** Prototype navigation per workspace (labels and order mirror the module manifests). */
export type ScreenKey =
  | 'home' | 'program' | 'login'
  | 'company-dashboard' | 'company-application' | 'company-tasks'
  | 'coach-dashboard' | 'mentor-evaluation' | 'council-applicant'
  | 'admin-users' | 'admin-program-builder' | 'admin-brand';

export interface ProtoNav {
  label: string;
  icon: NavIcon;
  screen?: ScreenKey;
  state?: 'locked' | 'preview';
}

export const WORKSPACE_NAV: Record<'company' | 'coach' | 'mentor' | 'council' | 'admin', { title: string; user: string; role: string; items: ProtoNav[] }> = {
  company: {
    title: 'فضای کاری شرکت',
    user: 'شرکت نمونه',
    role: 'مالک حساب',
    items: [
      { label: 'داشبورد', icon: 'layout-dashboard', screen: 'company-dashboard' },
      { label: 'پروفایل شرکت و درخواست', icon: 'building-2', screen: 'company-application' },
      { label: 'برنامه و آموزش', icon: 'graduation-cap' },
      { label: 'وظایف و گزارش‌دهی', icon: 'list-checks', screen: 'company-tasks' },
      { label: 'ارتباطات و منتورینگ', icon: 'messages-square' },
      { label: 'عملکرد و سوابق', icon: 'chart-line' },
    ],
  },
  coach: {
    title: 'فضای کاری کوچ',
    user: 'کوچ نمونه',
    role: 'کوچ',
    items: [
      { label: 'داشبورد', icon: 'layout-dashboard', screen: 'coach-dashboard' },
      { label: 'شرکت‌ها و پروفایل‌ها', icon: 'building-2' },
      { label: 'پذیرش و ارزیابی', icon: 'clipboard-check' },
      { label: 'پایش و پیشرفت', icon: 'activity' },
      { label: 'جلسات و هماهنگی', icon: 'calendar-days' },
    ],
  },
  mentor: {
    title: 'فضای کاری منتور و ارزیاب',
    user: 'منتور نمونه',
    role: 'منتور و ارزیاب',
    items: [
      { label: 'داشبورد', icon: 'layout-dashboard' },
      { label: 'شرکت‌ها و تخصیص‌ها', icon: 'building-2' },
      { label: 'منتورینگ و جلسات', icon: 'handshake' },
      { label: 'ارزیابی‌ها و گزارش‌ها', icon: 'file-text', screen: 'mentor-evaluation' },
    ],
  },
  council: {
    title: 'فضای کاری شورای راهبردی',
    user: 'عضو شورا نمونه',
    role: 'عضو شورای راهبردی',
    items: [
      { label: 'داشبورد', icon: 'layout-dashboard' },
      { label: 'پذیرش و ارزیابی متقاضیان', icon: 'scale', screen: 'council-applicant' },
      { label: 'ارزیابی پروژه و عملکرد', icon: 'folder-kanban' },
    ],
  },
  admin: {
    title: 'پنل مدیریت',
    user: 'مدیر نمونه',
    role: 'مدیر کل',
    items: [
      { label: 'داشبورد', icon: 'layout-dashboard' },
      { label: 'برنامه‌ها و فعالیت‌ها', icon: 'folder-kanban', screen: 'admin-program-builder' },
      { label: 'کاربران و دسترسی‌ها', icon: 'shield-check', screen: 'admin-users' },
      { label: 'شرکت‌ها و CRM', icon: 'building-2' },
      { label: 'وب‌سایت و محتوا', icon: 'globe', screen: 'admin-brand' },
      { label: 'مالی و پرداخت‌ها', icon: 'wallet' },
      { label: 'پشتیبانی و ارتباطات', icon: 'life-buoy' },
      { label: 'گزارش‌ها و مدیریت سیستم', icon: 'settings' },
    ],
  },
};

export const PUBLIC_NAV = ['درباره ما', 'برنامه‌ها', 'خدمات', 'منابع و محتوا', 'اخبار و بلاگ', 'سؤالات متداول', 'تماس با ما'];
