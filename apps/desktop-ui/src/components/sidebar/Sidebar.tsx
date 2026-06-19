import * as React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Monitor, Users, Package, LayoutDashboard, ClipboardList, ShieldCheck,
  FileCheck, Settings, PanelLeftClose, LogOut, ChevronsUpDown, UserCircle, Settings2,
  Sun, Moon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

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

const navSections: { label: string; items: { to: string; icon: LucideIcon; label: string }[] }[] = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/machines', icon: Monitor,       label: 'Machines' },
      { to: '/tasks',    icon: ClipboardList, label: 'Tasks'    },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/employees', icon: Users,       label: 'Employees' },
      { to: '/users',     icon: ShieldCheck, label: 'Users'     },
    ],
  },
  {
    label: 'Resources',
    items: [
      { to: '/inventory', icon: Package,   label: 'Inventory'         },
      { to: '/forms',     icon: FileCheck, label: 'Forms & Approvals' },
      { to: '/settings',  icon: Settings,  label: 'Settings'          },
    ],
  },
];

// ── Nav item ──────────────────────────────────────────────────

function NavItem({ to, icon: Icon, label, open }: { to: string; icon: LucideIcon; label: string; open: boolean }) {
  return (
    <Tooltip open={open ? false : undefined}>
      <TooltipTrigger asChild>
        <NavLink
          to={to}
          className={({ isActive }) => cn(
            'group flex h-9 w-full items-center rounded-lg transition-all duration-200',
            open ? 'px-3' : 'justify-center px-0',
            isActive
              ? 'bg-primary/10 text-primary font-semibold border-l-2 border-primary'
              : 'text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))]/60 hover:text-[hsl(var(--sidebar-foreground))]',
          )}
        >
          {({ isActive }) => (
            <>
              <Icon
                size={open ? 16 : 18}
                className={cn('shrink-0 transition-[color,width,height] duration-200', isActive ? 'text-primary' : '')}
              />
              <span className={cn(
                'truncate text-[13px] leading-none transition-all duration-200 whitespace-nowrap',
                open ? 'opacity-100 max-w-[160px] ml-3' : 'opacity-0 max-w-0 ml-0 overflow-hidden',
              )}>
                {label}
              </span>
            </>
          )}
        </NavLink>
      </TooltipTrigger>
      <TooltipContent side="right" className="text-xs font-medium">{label}</TooltipContent>
    </Tooltip>
  );
}

// ── Sidebar ───────────────────────────────────────────────────

export function Sidebar() {
  const { open, setOpen } = useSidebar();
  const { username, logout } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const navigate = useNavigate();
  const [logoutOpen, setLogoutOpen] = React.useState(false);

  const initials = username ? username.slice(0, 2).toUpperCase() : '?';

  function handleLogout() {
    logout();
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
        <div className="flex h-14 shrink-0 items-center border-b border-[hsl(var(--sidebar-border))] px-2 gap-2">
          <Tooltip open={open ? false : undefined}>
            <TooltipTrigger asChild>
              <button
                onClick={() => !open && setOpen(true)}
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
            open ? 'opacity-100 max-w-full' : 'opacity-0 max-w-0',
          )}>
            <p className="text-xs font-semibold text-[hsl(var(--sidebar-foreground))] truncate leading-tight">
              Enterprise IT
            </p>
            <p className="text-[9px] font-medium uppercase tracking-widest text-[hsl(var(--sidebar-foreground))]/40 truncate">
              IT Management
            </p>
          </div>

          <button
            onClick={() => setOpen((v) => !v)}
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-200',
              'text-[hsl(var(--sidebar-foreground))]/40 hover:text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]',
              open ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden',
            )}
          >
            <PanelLeftClose size={14} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 overflow-x-hidden overflow-y-auto">
          <ul className={cn('flex flex-col gap-0.5 transition-all duration-200', open ? 'px-2' : 'items-center px-1.5')}>
            {navSections.map((section, sectionIdx) => (
              <React.Fragment key={section.label}>
                <li className={cn(sectionIdx > 0 && 'mt-3')}>
                  <p className={cn(
                    'px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/40 transition-all duration-200',
                    open ? 'opacity-100 h-auto' : 'opacity-0 h-0 overflow-hidden',
                  )}>
                    {section.label}
                  </p>
                </li>
                {section.items.map((item) => (
                  <li key={item.to} className="w-full">
                    <NavItem {...item} open={open} />
                  </li>
                ))}
              </React.Fragment>
            ))}
          </ul>
        </nav>

        {/* User footer */}
        <div className="shrink-0 border-t border-[hsl(var(--sidebar-border))] p-2">
          {/* Theme toggle row — only visible when expanded */}
          <div className={cn(
            'flex items-center justify-end mb-1 transition-all duration-200',
            open ? 'opacity-100 h-7' : 'opacity-0 h-0 overflow-hidden',
          )}>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-200',
                'text-[hsl(var(--sidebar-foreground))]/40 hover:text-[hsl(var(--sidebar-foreground))]/80 hover:bg-[hsl(var(--sidebar-accent))]',
              )}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn(
                'flex w-full items-center rounded-lg py-2 transition-colors duration-200',
                'hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-accent-foreground))]',
                open ? 'gap-2.5 px-2' : 'justify-center px-0',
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
                  <span className="truncate text-xs font-semibold text-[hsl(var(--sidebar-foreground))] leading-tight">
                    {username}
                  </span>
                  <span className="truncate text-[10px] text-[hsl(var(--sidebar-foreground))]/45 leading-tight">
                    Administrator
                  </span>
                </div>
                <ChevronsUpDown size={13} className={cn(
                  'shrink-0 text-[hsl(var(--sidebar-foreground))]/30 transition-all duration-200',
                  open ? 'opacity-100' : 'opacity-0 w-0',
                )} />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent side={open ? 'top' : 'right'} align={open ? 'end' : 'start'} sideOffset={6} className="w-56">
              <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
                <Avatar className="w-8 h-8 rounded-lg">
                  <AvatarFallback className="rounded-lg bg-blue-600/20 border border-blue-600/30 text-blue-400 text-[11px] font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold truncate">{username}</span>
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))] truncate">Administrator</span>
                </div>
              </DropdownMenuLabel>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => navigate('/profile')} className="cursor-pointer">
                  <UserCircle size={14} /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/settings')} className="cursor-pointer">
                  <Settings2 size={14} /> Settings
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => setTimeout(() => setLogoutOpen(true), 0)}
                  className="text-red-400 cursor-pointer focus:bg-red-500/10 focus:text-red-400"
                >
                  <LogOut size={14} /> Sign out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out</AlertDialogTitle>
            <AlertDialogDescription>You'll need to sign in again to access the app.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              onClick={handleLogout}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Sign out
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
