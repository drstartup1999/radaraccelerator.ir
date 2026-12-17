import 'server-only';
import { DEFAULT_HOME_CONTENT, type BrandTokens, type HomePayload, type Me, type PublicProgram, type PublicProgramDetail, type WorkspaceKey, type WorkspaceNavigation } from '@radar/contracts';
import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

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
  } catch (e) {
    unstable_rethrow(e); // let Next's own control-flow errors through
    return null; // fall back to tokens.css defaults; never block rendering on branding
  }
}

/** Home page content. Falls back to the built-in placeholder copy so the public site never breaks. */
export async function getHomeContent(): Promise<HomePayload> {
  try {
    return await apiGet<HomePayload>('/content/home');
  } catch (e) {
    unstable_rethrow(e);
    console.error('home content unavailable, using defaults', e);
    return { content: DEFAULT_HOME_CONTENT, faq: [], version: 0 };
  }
}

/** Programs open to visitors. `null` means the API could not be reached (the page shows an error state, not an empty one). */
export async function getPublicPrograms(scope: 'current' | 'all' = 'current'): Promise<PublicProgram[] | null> {
  try {
    return await apiGet<PublicProgram[]>(`/programs/public${scope === 'all' ? '?scope=all' : ''}`);
  } catch (e) {
    unstable_rethrow(e);
    console.error('public programs unavailable', e);
    return null;
  }
}

/** One public program; `null` when it does not exist or is not public. Other failures go to the error page. */
export async function getPublicProgram(path: string): Promise<PublicProgramDetail | null> {
  try {
    return await apiGet<PublicProgramDetail>(`/programs/public/${encodeURIComponent(path)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
