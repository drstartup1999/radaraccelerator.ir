/**
 * Admin › Reports & system management › System settings and integrations (Admin §10.6; 7.3f, P-68).
 * A read-only status view: secrets live only in the server environment and never reach the client; each
 * setting a person may change is edited in its own module (brand, finance, backup), which this page links to.
 */

export const INTEGRATION_STATUSES = ['ready', 'test', 'missing', 'off'] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];
export const INTEGRATION_STATUS_LABELS: Record<IntegrationStatus, string> = {
  ready: 'آماده',
  test: 'حالت آزمایشی',
  missing: 'تنظیم نشده',
  off: 'خاموش',
};

export const INTEGRATION_KEYS = ['sms', 'email', 'payment', 'files', 'backup'] as const;
export type IntegrationKey = (typeof INTEGRATION_KEYS)[number];

export const APP_ENV_LABELS = {
  development: 'توسعه',
  test: 'تست خودکار',
  staging: 'آزمایشی (Staging)',
  production: 'اصلی (Production)',
} as const;
export type AppEnvName = keyof typeof APP_ENV_LABELS;

/** Whether a secret is present in the environment. Only its name and presence ever leave the server. */
export interface SecretPresence {
  name: string;
  set: boolean;
}

export interface IntegrationView {
  key: IntegrationKey;
  title: string;
  status: IntegrationStatus;
  /** The provider or driver in use, in words (e.g. «درگاه آزمایشی»). */
  provider: string;
  detail: string;
  /** Where a person changes it: the panel (with the page that does it) or the server environment. */
  configuredIn: 'panel' | 'env';
  /** The page that changes it, as a path key the web maps to a route. */
  manage: 'finance-settings' | 'backup' | null;
  secrets: SecretPresence[];
}

export interface SystemStatusView {
  general: {
    env: AppEnvName;
    timezone: string;
    calendar: string;
    currency: string;
    webOrigin: string;
    version: string | null;
    schemaVersion: string | null;
    startedAt: string;
  };
  integrations: IntegrationView[];
}
