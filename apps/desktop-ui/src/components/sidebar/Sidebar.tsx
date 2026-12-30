import { signOut } from '@/features/auth/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ProfileDialog } from '@/features/account/ProfileDialog';
import { SettingsDialog } from '@/features/account/SettingsDialog';
import * as React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Monitor, Users, Package, LayoutDashboard, ClipboardList, ShieldCheck,
  FileCheck, KeyRound, LifeBuoy, ScrollText, PanelLeftClose, LogOut, ChevronsUpDown, UserCircle, Settings2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useQueryClient } from '@tanstack/react-query';
import { ROLE_NAMES, usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// ── Context ───────────────────────────────────────────────────

interface SidebarCtx { open: boolean; setOpen: React.Dispatch<React.SetStateAction<boolean>>; }
const SidebarContext = React.createContext<SidebarCtx>({ open: true, setOpen: () => {} });
export function useSidebar() { return React.useContext(SidebarContext); }

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(true);
  return (
    <SidebarContext.Provider value={{ open, setOpen }}>
      <TooltipProvider delayDuration={0}>
        <div className="flex w-full h-full">
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

// ── Nav data ──────────────────────────────────────────────────

const navItems: { to: string; icon: LucideIcon; label: string }[] = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard'         },
  { to: '/machines',  icon: Monitor,         label: 'Machines'          },
  { to: '/employees', icon: Users,           label: 'Employees'         },
  { to: '/inventory', icon: Package,         label: 'Inventory'         },
  { to: '/tasks',     icon: ClipboardList,   label: 'Tasks'             },
  { to: '/tickets',   icon: LifeBuoy,        label: 'Helpdesk'          },
  { to: '/forms',     icon: FileCheck,       label: 'Forms and approvals' },
  { to: '/users',     icon: ShieldCheck,     label: 'Users'             },
  { to: '/permissions', icon: KeyRound,      label: 'Permissions'       },
  { to: '/audit',     icon: ScrollText,      label: 'Audit log' },
];

// ── Nav item ──────────────────────────────────────────────────

function NavItem({ to, icon: Icon, label, open }: { to: string; icon: LucideIcon; label: string; open: boolean }) {
  return (
    <Tooltip open={open ? false : undefined}>
      <TooltipTrigger asChild>
        {/* className must be a string: TooltipTrigger's asChild would stringify NavLink's function form */}
        <NavLink
          to={to}
          className={cn(
            'group flex h-9 w-full items-center rounded-lg text-sm transition-colors duration-150',
            'outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--sidebar-ring))]',
            'text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))]/50 hover:text-[hsl(var(--sidebar-foreground))]',
            'aria-[current=page]:bg-[hsl(var(--sidebar-accent))] aria-[current=page]:font-medium aria-[current=page]:text-[hsl(var(--sidebar-accent-foreground))]',
            open ? 'px-3' : 'justify-center px-0',
          )}
        >
          <Icon size={18} className="shrink-0 group-aria-[current=page]:text-blue-400" />
          <span className={cn(
            'truncate transition-[opacity,max-width,margin] duration-200',
            open ? 'opacity-100 max-w-[160px] ml-3' : 'opacity-0 max-w-0 ml-0',
          )}>
            {label}
          </span>
        </NavLink>
      </TooltipTrigger>
      <TooltipContent side="right" className="text-xs font-medium">{label}</TooltipContent>
    </Tooltip>
  );
}

// ── Sidebar ───────────────────────────────────────────────────

export function Sidebar() {
  const { open, setOpen } = useSidebar();
  const { username, role } = useAuthStore();
  const { pages, canEdit } = usePermissions();
  const roleName = role ? ROLE_NAMES[role] : '';
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const [dialog, setDialog] = React.useState<'profile' | 'settings' | null>(null);

  const initials = username ? username.slice(0, 2).toUpperCase() : '?';

  function handleLogout() {
    void signOut();
    qc.clear();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <aside
        data-state={open ? 'expanded' : 'collapsed'}
        style={{
          width:    open ? 'var(--sidebar-width)' : 'var(--sidebar-width-icon)',
          minWidth: open ? 'var(--sidebar-width)' : 'var(--sidebar-width-icon)',
        }}
        className="flex flex-col h-full bg-[hsl(var(--sidebar))] border-r border-[hsl(var(--sidebar-border))] transition-[width,min-width] duration-200 ease-in-out overflow-hidden"
      >
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center border-b border-[hsl(var(--sidebar-border))] px-2.5">
          <Tooltip open={open ? false : undefined}>
            <TooltipTrigger asChild>
              <button
                onClick={() => !open && setOpen(true)}
                aria-label={open ? 'Enterprise IT' : 'Expand sidebar'}
                tabIndex={open ? -1 : undefined}
                className={cn(
                  'flex shrink-0 items-center justify-center rounded-lg border transition-colors duration-200',
                  'bg-blue-600/20 border-blue-600/30 hover:bg-blue-600/30',
                  open ? 'h-8 w-8 cursor-default' : 'h-9 w-9',
                )}
              >
                <Monitor size={open ? 14 : 17} className="text-blue-400 transition-[width,height] duration-200" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs font-medium">Enterprise IT</TooltipContent>
          </Tooltip>

          <div className={cn(
            'flex flex-col min-w-0 flex-1 overflow-hidden transition-all duration-200',
            open ? 'opacity-100 max-w-full mx-2.5' : 'opacity-0 max-w-0',
          )}>
            <p className="text-sm font-semibold text-[hsl(var(--sidebar-foreground))] truncate leading-tight">
              Enterprise IT
            </p>
            <p className="text-xs text-[hsl(var(--sidebar-foreground))]/60 truncate">
              IT Management
            </p>
          </div>

          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Collapse sidebar"
            tabIndex={open ? undefined : -1}
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-200',
              'text-[hsl(var(--sidebar-foreground))]/60 hover:text-[hsl(var(--sidebar-foreground))] hover:bg-[hsl(var(--sidebar-accent))]',
              open ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden',
            )}
          >
            <PanelLeftClose size={16} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 overflow-x-hidden overflow-y-auto">
          <ul className={cn('flex flex-col gap-1', open ? 'px-2' : 'items-center px-2.5')}>
            {navItems.filter((item) => pages.includes(item.to.slice(1))).map(({ to, icon, label }) => (
              <li key={to} className="w-full">
                <NavItem to={to} icon={icon} label={label} open={open} />
              </li>
            ))}
          </ul>
        </nav>

        {/* User footer */}
        <div className="shrink-0 border-t border-[hsl(var(--sidebar-border))] p-2">
          {/* Not modal: its lock on the page would stay behind after a dialog opened from it */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button className={cn(
                'flex w-full items-center rounded-lg py-2 transition-colors duration-200',
                'hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
                open ? 'gap-2.5 px-1' : 'justify-center px-0',
              )}>
                <Avatar className="w-8 h-8 rounded-lg shrink-0">
                  <AvatarFallback className="rounded-lg bg-blue-600/20 border border-blue-600/30 text-blue-400 text-[11px] font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className={cn(
                  'flex flex-col flex-1 min-w-0 text-left overflow-hidden transition-all duration-200',
                  open ? 'opacity-100 max-w-full' : 'opacity-0 max-w-0',
                )}>
                  <span className="truncate text-sm font-medium text-[hsl(var(--sidebar-foreground))] leading-tight">
                    {username}
                  </span>
                  <span className="truncate text-xs text-[hsl(var(--sidebar-foreground))]/60 leading-tight">
                    {roleName}
                  </span>
                </div>
                <ChevronsUpDown size={13} className={cn(
                  'shrink-0 text-[hsl(var(--sidebar-foreground))]/60 transition-all duration-200',
                  open ? 'opacity-100' : 'opacity-0 w-0',
                )} />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent side={open ? 'top' : 'right'} align={open ? 'end' : 'start'} sideOffset={6} className={open ? 'w-(--radix-dropdown-menu-trigger-width)' : 'w-56'}>
              <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
                <Avatar className="w-8 h-8 rounded-lg">
                  <AvatarFallback className="rounded-lg bg-blue-600/20 text-blue-400 text-[11px] font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold truncate">{username}</span>
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))] truncate">{roleName}</span>
                </div>
              </DropdownMenuLabel>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setDialog('profile')} className="cursor-pointer">
                  <UserCircle size={14} /> Profile
                </DropdownMenuItem>
                {canEdit && <DropdownMenuItem onClick={() => setDialog('settings')} className="cursor-pointer">
                  <Settings2 size={14} /> Settings
                </DropdownMenuItem>}
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => setLogoutOpen(true)}
                  className="text-red-400 cursor-pointer focus:bg-red-500/10 focus:text-red-400"
                >
                  <LogOut size={14} /> Sign out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {dialog === 'profile' && <ProfileDialog onClose={() => setDialog(null)} />}
      {dialog === 'settings' && <SettingsDialog onClose={() => setDialog(null)} />}
      <ConfirmDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Sign out?" action="Sign out" safe onConfirm={handleLogout}>
        You need to sign in again to use the app.
      </ConfirmDialog>
    </>
  );
}
