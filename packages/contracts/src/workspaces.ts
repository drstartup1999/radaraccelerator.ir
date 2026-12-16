/** The six sections of RADAR. Public is not a signed-in workspace. */
export const WORKSPACES = ['company', 'coach', 'mentor', 'council', 'admin'] as const;
export type WorkspaceKey = (typeof WORKSPACES)[number];

/** URL prefix of each workspace. Company routes follow the spec (/workspace/...). */
export const WORKSPACE_BASE_PATH: Record<WorkspaceKey, string> = {
  company: '/workspace',
  coach: '/coach',
  mentor: '/mentor',
  council: '/council',
  admin: '/admin',
};

export const WORKSPACE_LABEL: Record<WorkspaceKey, string> = {
  company: 'فضای کاری شرکت',
  coach: 'فضای کاری کوچ',
  mentor: 'فضای کاری منتور و ارزیاب',
  council: 'فضای کاری شورای راهبردی',
  admin: 'پنل مدیریت',
};

export function workspaceFromPath(pathname: string): WorkspaceKey | null {
  for (const ws of WORKSPACES) {
    const base = WORKSPACE_BASE_PATH[ws];
    if (pathname === base || pathname.startsWith(`${base}/`)) return ws;
  }
  return null;
}
