import type { Role } from '@/types/auth'

/** Mirrors Role.canManage() in the backend. */
export function manageableRoles(role?: Role): Role[] {
  if (role === 'SUPER_ADMIN') return ['ADMIN', 'OFFICER']
  if (role === 'ADMIN') return ['OFFICER']
  return []
}
