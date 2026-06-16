import { NavLink } from 'react-router-dom';
import { Monitor, Users, Package, LogOut, LayoutDashboard, ClipboardList, ShieldCheck, FileCheck, Settings } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard'        },
  { to: '/machines',  icon: Monitor,         label: 'Machines'         },
  { to: '/employees', icon: Users,           label: 'Employees'        },
  { to: '/inventory', icon: Package,         label: 'Inventory'        },
  { to: '/tasks',     icon: ClipboardList,   label: 'Tasks'            },
  { to: '/users',     icon: ShieldCheck,     label: 'Users'            },
  { to: '/forms',     icon: FileCheck,       label: 'Forms & Approvals'},
  { to: '/settings',  icon: Settings,        label: 'Settings'         },
];

export function Sidebar() {
  const { username, logout } = useAuthStore();

  return (
    <aside className="w-56 flex flex-col bg-surface-raised border-r border-slate-700/50">
      <div className="px-4 py-5 border-b border-slate-700/50">
        <span className="text-sm font-semibold text-slate-300 tracking-widest uppercase">
          Enterprise IT
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-blue-600/20 text-blue-400'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/40'
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-700/50">
        <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-500">
          <span className="flex-1 truncate">{username}</span>
          <button
            onClick={logout}
            title="Sign out"
            className="p-1 rounded hover:text-slate-300 hover:bg-slate-700/40 transition-colors"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
