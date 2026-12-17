import type { ReactNode } from 'react';
import { ApplicationScreen, CompanyDashboardScreen, TasksScreen } from './company';
import { AdminUsersScreen, BrandSettingsScreen, ProgramBuilderScreen } from './admin';
import { CoachDashboardScreen, CouncilApplicantScreen, MentorEvaluationScreen } from './internal';
import type { ScreenKey } from './nav';
import { HomeScreen, LoginScreen, ProgramScreen } from './public';
import type { Go } from './shells';

export const SCREENS: Record<ScreenKey, { group: string; title: string; render: (go: Go, q: Record<string, string | undefined>) => ReactNode }> = {
  home: { group: 'سایت عمومی', title: 'صفحه‌ی خانه', render: (go) => <HomeScreen go={go} /> },
  program: { group: 'سایت عمومی', title: 'جزئیات برنامه', render: (go) => <ProgramScreen go={go} /> },
  login: { group: 'سایت عمومی', title: 'ورود با موبایل', render: (go, q) => <LoginScreen go={go} step={q.step === 'code' ? 'code' : 'phone'} /> },
  'company-dashboard': { group: 'شرکت', title: 'داشبورد شرکت', render: (go) => <CompanyDashboardScreen go={go} /> },
  'company-application': { group: 'شرکت', title: 'فرم درخواست پذیرش', render: (go) => <ApplicationScreen go={go} /> },
  'company-tasks': { group: 'شرکت', title: 'وظایف و گزارش‌دهی', render: (go) => <TasksScreen go={go} /> },
  'coach-dashboard': { group: 'کوچ', title: 'داشبورد کوچ', render: (go) => <CoachDashboardScreen go={go} /> },
  'mentor-evaluation': { group: 'منتور و ارزیاب', title: 'ارزیابی دانش کسب‌وکار', render: (go) => <MentorEvaluationScreen go={go} /> },
  'council-applicant': { group: 'شورای راهبردی', title: 'پرونده‌ی متقاضی', render: (go) => <CouncilApplicantScreen go={go} /> },
  'admin-users': { group: 'مدیریت', title: 'کاربران و دسترسی‌ها', render: (go) => <AdminUsersScreen go={go} /> },
  'admin-program-builder': { group: 'مدیریت', title: 'ساخت برنامه', render: (go) => <ProgramBuilderScreen go={go} /> },
  'admin-brand': { group: 'مدیریت', title: 'هویت بصری', render: (go) => <BrandSettingsScreen go={go} /> },
};

export function makeGo(theme: string | undefined): Go {
  return (screen, extra) => {
    const params = [theme === 'dark' ? 'theme=dark' : '', extra ?? ''].filter(Boolean).join('&');
    return `/review/screens/${screen}${params ? `?${params}` : ''}`;
  };
}
