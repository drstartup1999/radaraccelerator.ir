import 'server-only';
import type { BrandTokens, Me, WorkspaceKey, WorkspaceNavigation } from '@radar/contracts';
import { cookies } from 'next/headers';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
export const SESSION_COOKIE = 'radar_session';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Server-side call to the API, forwarding the user's session cookie. */
async function apiGet<T>(path: string): Promise<T> {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    headers: session ? { cookie: `${SESSION_COOKIE}=${session}` } : {},
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, body?.message ?? res.statusText);
  }
  return (await res.json()) as T;
}

export async function getMe(): Promise<Me | null> {
  try {
    return await apiGet<Me>('/me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export function getNavigation(ws: WorkspaceKey): Promise<WorkspaceNavigation> {
  return apiGet<WorkspaceNavigation>(`/me/navigation?workspace=${ws}`);
}

export async function getBranding(): Promise<BrandTokens | null> {
  try {
    return await apiGet<BrandTokens | null>('/branding');
  } catch {
    return null; // fall back to tokens.css defaults; never block rendering on branding
  }
}
