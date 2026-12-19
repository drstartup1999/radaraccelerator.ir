/**
 * Admin dashboard (Admin spec §3, Module 1; 8.2a). Each module contributes its own widget from its own data; the
 * server leaves out every widget the signed-in admin has no permission for, so the page never shows what the admin
 * could not open.
 */
export const DASHBOARD_TONES = ['neutral', 'attention', 'danger', 'success'] as const;
export type DashboardTone = (typeof DASHBOARD_TONES)[number];

export interface DashboardMetric {
  label: string;
  value: number;
  /** Shown as Toman (value is IRR). */
  money?: boolean;
  href?: string | null;
  tone?: DashboardTone;
  /** Also listed under «نیاز به اقدام» when the value is above zero. */
  action?: boolean;
}

export interface DashboardItem {
  title: string;
  meta: string;
  /** ISO time shown next to the item. */
  at?: string | null;
  href?: string | null;
  tone?: DashboardTone;
}

export interface DashboardWidget {
  key: string;
  title: string;
  /** Where «همه» leads. */
  href: string;
  metrics: DashboardMetric[];
  items: DashboardItem[];
  /** Text when there are no items. */
  empty?: string;
}

export interface AdminDashboardView {
  /** Pending work collected from every widget's action metrics, biggest first. */
  actions: { label: string; value: number; href: string | null; widget: string }[];
  widgets: DashboardWidget[];
  /** Widgets that could not be loaded right now (by title); the rest still show. */
  failed: string[];
}
