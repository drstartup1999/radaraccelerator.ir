'use client';

export interface ClientApiError {
  status: number;
  message: string;
  fields?: Record<string, string>;
  retryAfter?: number;
  /** The whole error body, for errors that carry more than a message (e.g. calendar conflicts). */
  body?: unknown;
}

/** Browser-side call through the same-origin /api proxy. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: init.body ? { 'content-type': 'application/json' } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw { status: 0, message: 'اتصال برقرار نشد. اینترنت خود را بررسی کنید و دوباره تلاش کنید.' } satisfies ClientApiError;
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const message = (body?.message as { message?: string } | string | undefined) ?? '';
    throw {
      status: res.status,
      message:
        typeof message === 'string' && message
          ? message
          : typeof message === 'object' && message?.message
            ? message.message
            : 'خطایی رخ داد. لطفاً دوباره تلاش کنید.',
      fields: body?.fields as Record<string, string> | undefined,
      body,
      retryAfter: (typeof message === 'object' ? (message as { retryAfter?: number }).retryAfter : undefined) ?? (body?.retryAfter as number | undefined),
    } satisfies ClientApiError;
  }
  return body as T;
}

/** Uploads one file as the raw request body (the API checks its real type and size). */
export async function apiUpload<T>(path: string, file: File): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file, credentials: 'same-origin' });
  } catch {
    throw { status: 0, message: 'بارگذاری انجام نشد. اینترنت خود را بررسی کنید و دوباره تلاش کنید.' } satisfies ClientApiError;
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const m = body?.message as { message?: string } | string | undefined;
    const message = typeof m === 'string' && m ? m : typeof m === 'object' && m?.message ? m.message : res.status === 413 ? 'حجم فایل بیش از اندازه است.' : 'بارگذاری انجام نشد.';
    throw { status: res.status, message } satisfies ClientApiError;
  }
  return body as T;
}
