/** Typed environment. Read once; fail fast on unsafe combinations. */
export interface AppConfig {
  /** APP_ENV: where this instance runs. Staging runs a production build with test helpers allowed. */
  env: 'development' | 'test' | 'staging' | 'production';
  port: number;
  databaseUrl: string;
  webOrigin: string;
  /** Dev/test only. */
  otpFixedCode: string | null;
  cookieSecure: boolean;
  sessionDays: number;
  otpResendSeconds: number;
  otpMaxPerHour: number;
  /** Codes one IP address may request per hour, across all numbers (limits SMS abuse on sign-up). */
  otpMaxPerIpHour: number;
  /** Contact-form messages one IP address may send per hour (D-13). */
  contactMaxPerIpHour: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = (env.APP_ENV ?? (env.NODE_ENV === 'production' ? 'production' : env.NODE_ENV ?? 'development')) as AppConfig['env'];
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const otpFixedCode = env.OTP_DEV_FIXED_CODE?.trim() || null;
  if (nodeEnv === 'production' && otpFixedCode) {
    throw new Error('OTP_DEV_FIXED_CODE must not be set when APP_ENV=production');
  }
  return {
    env: nodeEnv,
    port: Number(env.PORT ?? 4000),
    databaseUrl,
    webOrigin: env.WEB_ORIGIN ?? 'http://localhost:3000',
    otpFixedCode,
    cookieSecure: nodeEnv === 'production' || nodeEnv === 'staging',
    sessionDays: Number(env.SESSION_DAYS ?? 30),
    // Relaxed only for automated browser tests; production keeps the defaults.
    otpResendSeconds: nodeEnv === 'production' ? 60 : Number(env.OTP_RESEND_SECONDS ?? 60),
    otpMaxPerHour: nodeEnv === 'production' ? 5 : Number(env.OTP_MAX_PER_HOUR ?? 5),
    otpMaxPerIpHour: nodeEnv === 'production' ? 30 : Number(env.OTP_MAX_PER_IP_HOUR ?? env.OTP_MAX_PER_HOUR ?? 30),
    contactMaxPerIpHour: nodeEnv === 'production' ? 5 : Number(env.CONTACT_MAX_PER_IP_HOUR ?? 5),
  };
}

export const APP_CONFIG = Symbol('APP_CONFIG');
