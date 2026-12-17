import type { AdminUserDetail } from '@radar/contracts';

/** What the signed-in admin may change on this user; the API enforces the same rules (UsersAdminService). */
export interface EditRights {
  self: boolean;
  manage: boolean;
  permissions: boolean;
  superActor: boolean;
}

export function canEditTarget(rights: EditRights, user: Pick<AdminUserDetail, 'roles'>): boolean {
  if (!rights.manage) return false;
  if (user.roles.includes('super_admin') && !rights.superActor) return false;
  if (user.roles.includes('admin') && !rights.permissions) return false;
  return true;
}
