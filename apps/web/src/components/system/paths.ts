/** Admin › Reports & System routes (7.3). Plain module so server and client components share them. */
export const REPORTS_BASE = '/admin/reports';
export const ACTIVITY = '/admin/reports/activity';
export const activityHref = (q: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '' && !(k === 'page' && v === 1)) sp.set(k, String(v));
  return sp.size ? `${ACTIVITY}?${sp}` : ACTIVITY;
};

/** Report builder (7.3b, P-63). The definition travels as JSON in `r`, so any report is a shareable address. */
export const BUILDER = '/admin/reports/builder';
export const builderHref = (def?: object | null, extra: { page?: number; saved?: string } = {}) => {
  const sp = new URLSearchParams();
  if (def) sp.set('r', JSON.stringify(def));
  if (extra.saved) sp.set('saved', extra.saved);
  if (extra.page && extra.page > 1) sp.set('page', String(extra.page));
  return sp.size ? `${BUILDER}?${sp}` : BUILDER;
};
/** The CSV download through the same-origin API proxy. */
export const builderExportHref = (def: object, format: 'csv' | 'xlsx' = 'csv') => `/api/admin/reports/builder/export?${new URLSearchParams({ r: JSON.stringify(def), format })}`;

/** Import and export (7.3c, P-64). */
export const DATA = '/admin/reports/data';
export const importHref = (id: string) => `${DATA}/imports/${id}`;
export const importTemplateHref = (target: string) => `/api/admin/reports/imports/template?target=${target}`;
export const importProblemsHref = (id: string) => `/api/admin/reports/imports/${id}/problems`;
export const BACKUP = '/admin/reports/backup';
export const SYSTEM = '/admin/reports/system';
