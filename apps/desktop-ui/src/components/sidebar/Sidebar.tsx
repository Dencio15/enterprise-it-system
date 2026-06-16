import { NavLink, useLocation } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Monitor, Users, Package, LayoutDashboard, ClipboardList, ShieldCheck, FileCheck, Settings } from 'lucide-react';
import {
  Sidebar as SidebarPrimitive,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import { NavUser } from '@/components/nav-user/NavUser';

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

function NavItem({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  const { pathname } = useLocation();
  const isActive = pathname === to || pathname.startsWith(`${to}/`);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={label}>
        <NavLink to={to}>
          <Icon />
          <span>{label}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function Sidebar() {
  return (
    <SidebarPrimitive collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Monitor className="size-5 text-primary shrink-0" />
          <span className="text-sm font-semibold tracking-widest uppercase truncate group-data-[collapsible=icon]:hidden">
            Enterprise IT
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => <NavItem key={item.to} {...item} />)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </SidebarPrimitive>
  );
}
