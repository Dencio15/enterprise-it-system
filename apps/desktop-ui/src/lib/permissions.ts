import type { Role } from '@enterprise-it/shared';
import { useAuthStore } from '@/store/authStore';

export const ROLE_NAMES: Record<Role, string> = { Admin: 'Admin', ITStaff: 'IT Staff', Viewer: 'Viewer' };

/** Only decides what to show. The server checks every request itself. */
export function usePermissions() {
  const role = useAuthStore((s) => s.role);
  return { isAdmin: role === 'Admin', canEdit: role === 'Admin' || role === 'ITStaff' };
}
