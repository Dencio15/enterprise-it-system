import * as React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Monitor, Users, Package, LayoutDashboard,
  ClipboardList, ShieldCheck, PanelLeft, LogOut, ChevronsUpDown,
  Sun, Moon, UserCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';

// ── Context ──────────────────────────────────────────────────────────────────

interface SidebarCtx { open: boolean; setOpen: React.Dispatch<React.SetStateAction<boolean>>; }
const SidebarContext = React.createContext<SidebarCtx>({ open: true, setOpen: () => {} });
export function useSidebar() { return React.useContext(SidebarContext); }

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(true);
  return (
    <SidebarContext.Provider value={{ open, setOpen }}>
      <TooltipProvider delayDuration={0}>
        <div className="flex w-full h-full" data-sidebar-provider>
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

// ── Nav items ────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/machines',  icon: Monitor,         label: 'Machines'  },
  { to: '/employees', icon: Users,           label: 'Employees' },
  { to: '/inventory', icon: Package,         label: 'Inventory' },
  { to: '/tasks',     icon: ClipboardList,   label: 'Tasks'     },
  { to: '/users',     icon: ShieldCheck,     label: 'Users'     },
];

// ── Sidebar ──────────────────────────────────────────────────────────────────

export function Sidebar() {
  const { open, setOpen } = useSidebar();
  const { username, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const initials = username ? username.slice(0, 2).toUpperCase() : '??';
  const isDark = theme === 'dark';
  const [logoutOpen, setLogoutOpen] = React.useState(false);

  const iconBtn = cn(
    'flex h-7 w-7 items-center justify-center rounded-[var(--radius)] transition-colors shrink-0',
    'text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
  );

  return (
    <>
      <aside
        data-state={open ? 'expanded' : 'collapsed'}
        style={{
          width: open ? 'var(--sidebar-width)' : 'var(--sidebar-width-icon)',
          minWidth: open ? 'var(--sidebar-width)' : 'var(--sidebar-width-icon)',
        }}
        className="flex flex-col h-full bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))] transition-[width,min-width] duration-200 ease-linear overflow-hidden"
      >
        {/* Header */}
        <div className={cn(
          'flex h-14 shrink-0 items-center border-b border-[hsl(var(--sidebar-border))] px-2',
          open ? 'justify-between' : 'justify-center',
        )}>
          {open && (
            <div className="ml-1 flex flex-col min-w-0">
              <span className="text-xs font-bold text-[hsl(var(--sidebar-foreground))] truncate leading-tight">
                Renegade X TOV
              </span>
              <span className="text-[9px] font-medium tracking-widest uppercase text-[hsl(var(--sidebar-foreground))]/50 truncate">
                IT Department
              </span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <button onClick={toggleTheme} className={iconBtn} aria-label="Toggle theme">
                  {isDark ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {isDark ? 'Light mode' : 'Dark mode'}
              </TooltipContent>
            </Tooltip>
            <button
              onClick={() => setOpen((o) => !o)}
              className={iconBtn}
              aria-label="Toggle sidebar"
            >
              <PanelLeft size={15} />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2 overflow-x-hidden overflow-y-auto">
          <ul className={cn(
            'flex flex-col gap-0.5',
            open ? 'px-2' : 'items-center px-1',
          )}>
            {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
              <li key={to} className={open ? 'w-full' : undefined}>
                {open ? (
                  <NavLink
                    to={to}
                    className={({ isActive }) => cn(
                      'flex h-8 w-full items-center gap-2 rounded-[var(--radius)] px-2 text-sm transition-colors',
                      isActive
                        ? 'bg-[hsl(var(--sidebar-accent))] text-[hsl(var(--sidebar-accent-foreground))] font-medium'
                        : 'text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
                    )}
                  >
                    <Icon size={15} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <NavLink
                        to={to}
                        className={({ isActive }) => cn(
                          'flex h-8 w-8 items-center justify-center rounded-[var(--radius)] transition-colors',
                          isActive
                            ? 'bg-[hsl(var(--sidebar-accent))] text-[hsl(var(--sidebar-accent-foreground))]'
                            : 'text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
                        )}
                      >
                        <Icon size={15} />
                      </NavLink>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="text-xs">{label}</TooltipContent>
                  </Tooltip>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {/* Nav User */}
        <div className="shrink-0 border-t border-[hsl(var(--sidebar-border))] p-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn(
                'flex w-full items-center gap-2 rounded-[var(--radius)] p-1.5 transition-colors hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
                !open && 'justify-center',
              )}>
                <Avatar className="h-7 w-7 shrink-0 rounded-[var(--radius)]">
                  <AvatarFallback className="rounded-[var(--radius)] bg-[hsl(var(--sidebar-accent))] text-[hsl(var(--sidebar-accent-foreground))] text-[10px]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {open && (
                  <>
                    <div className="flex flex-col flex-1 min-w-0 text-left">
                      <span className="truncate text-xs font-semibold text-[hsl(var(--sidebar-foreground))]">{username}</span>
                      <span className="truncate text-[10px] text-[hsl(var(--sidebar-foreground))]/50">Administrator</span>
                    </div>
                    <ChevronsUpDown size={13} className="shrink-0 text-[hsl(var(--sidebar-foreground))]/40" />
                  </>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={open ? 'top' : 'right'}
              align={open ? 'end' : 'start'}
              sideOffset={6}
              className="w-52"
            >
              <DropdownMenuLabel className="flex items-center gap-2 py-2">
                <Avatar className="h-7 w-7 rounded-[var(--radius)]">
                  <AvatarFallback className="rounded-[var(--radius)] text-[10px]">{initials}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-[hsl(var(--foreground))] truncate">{username}</span>
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))] truncate">Administrator</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => navigate('/account')} className="cursor-pointer">
                  <UserCircle size={14} />
                  Account
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => setLogoutOpen(true)}
                  className="text-red-400 focus:bg-red-500/10 focus:text-red-400 cursor-pointer"
                >
                  <LogOut size={14} />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Logout confirmation */}
      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to sign out of your account?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={logout}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
