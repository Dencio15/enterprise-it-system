import type { Role } from '@enterprise-it/shared';
import { useAuthStore } from '@/store/authStore';

export const ROLE_NAMES: Record<Role, string> = { Admin: 'Admin', HR: 'HR', ITStaff: 'IT Staff', Viewer: 'Viewer', Agent: 'Agent' };

const IT_PAGES = ['machines', 'dashboard', 'employees', 'inventory', 'tasks', 'tickets', 'forms'];
/** The first page is where a role lands after signing in. */
const PAGES: Record<Role, string[]> = {
  Admin: [...IT_PAGES, 'users', 'permissions', 'audit'], HR: ['employees'], ITStaff: IT_PAGES, Viewer: IT_PAGES, Agent: ['tickets'],
};

/** Only decides what to show. The server checks every request itself. */
export function usePermissions() {
  const role = useAuthStore((s) => s.role);
  return permissionsFor(role);
}

export function permissionsFor(role: Role | null) {
  const isAdmin = role === 'Admin';
  return {
    isAdmin,
    pages: role && Object.prototype.hasOwnProperty.call(PAGES, role) ? PAGES[role] : [],
    canEdit: isAdmin || role === 'ITStaff',
    canEditPeople: isAdmin || role === 'ITStaff' || role === 'HR',
    canReport: isAdmin || role === 'ITStaff' || role === 'Agent',
    seesPay: isAdmin || role === 'HR',
  };
}

export type Access = 'change' | 'look' | 'own' | 'none';
/** For the Permissions page. The rules themselves are in Roles.cs and on each endpoint of the server. */
export const ACCESS: { area: string; roles: Record<Role, Access> }[] = [
  { area: 'Employees',                       roles: { Admin: 'change', HR: 'change', ITStaff: 'change', Viewer: 'look', Agent: 'none' } },
  { area: 'Pay',                             roles: { Admin: 'change', HR: 'change', ITStaff: 'none',   Viewer: 'none', Agent: 'none' } },
  { area: 'Machines and floor plans',        roles: { Admin: 'change', HR: 'none',   ITStaff: 'change', Viewer: 'look', Agent: 'none' } },
  { area: 'Restart, shut down, remote access', roles: { Admin: 'change', HR: 'none', ITStaff: 'change', Viewer: 'none', Agent: 'none' } },
  { area: 'Remove a PC, reset its key',      roles: { Admin: 'change', HR: 'none',   ITStaff: 'none',   Viewer: 'none', Agent: 'none' } },
  { area: 'Inventory and tasks',             roles: { Admin: 'change', HR: 'none',   ITStaff: 'change', Viewer: 'look', Agent: 'none' } },
  { area: 'Helpdesk tickets',                roles: { Admin: 'change', HR: 'none',   ITStaff: 'change', Viewer: 'look', Agent: 'own' } },
  { area: 'Write forms',                     roles: { Admin: 'change', HR: 'none',   ITStaff: 'change', Viewer: 'look', Agent: 'none' } },
  { area: 'Approve forms',                   roles: { Admin: 'change', HR: 'none',   ITStaff: 'none',   Viewer: 'none', Agent: 'none' } },
  { area: 'Users and permissions',           roles: { Admin: 'change', HR: 'none',   ITStaff: 'none',   Viewer: 'none', Agent: 'none' } },
  { area: 'Audit log',                       roles: { Admin: 'look',   HR: 'none',   ITStaff: 'none',   Viewer: 'none', Agent: 'none' } },
];
