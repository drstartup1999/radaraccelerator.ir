'use client';

export interface ClientApiError {
  status: number;
  message: string;
  fields?: Record<string, string>;
  retryAfter?: number;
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
      retryAfter: (typeof message === 'object' ? (message as { retryAfter?: number }).retryAfter : undefined) ?? (body?.retryAfter as number | undefined),
    } satisfies ClientApiError;
  }
  return body as T;
}
