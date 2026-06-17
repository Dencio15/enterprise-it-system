# Phase 1 — Sidebar + NavUser + ThemeProvider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

---

## PROGRESS LOG (resume point — read this first)

**Branch:** `phase-1-sidebar-navuser-themeprovider` (created from `phase-0-design-system-foundation`, which is already merged into history at commit `7c7d3dd`)

**Execution mode:** Subagent-Driven Development (fresh implementer subagent per task, then spec-compliance reviewer subagent, then code-quality reviewer subagent — both reviews must pass before a task is marked done).

**Status as of last save:**

| Task | Status | Commit | Spec review | Quality review |
|---|---|---|---|---|
| 1. ExistsAsync exclusion param | ✅ DONE | `c6710aa` | ✅ pass (justified 3rd-file deviation in `CreateUserCommandHandler.cs` to fix a real compile break the plan missed) | ✅ pass, ready to merge |
| 2. User.UpdateProfile domain method | ✅ DONE | `799cdd7` | ✅ pass | ✅ pass, ready to merge |
| 3. UpdateProfileCommand + handler | ✅ DONE | `c04ed22` | ✅ pass | ✅ pass, ready to merge (minor non-blocking nit: `.Trim()` added here but not in sibling `CreateUserCommandHandler` — optional future consistency cleanup, not required) |
| 4. PATCH /api/users/{id} endpoint | ⬜ NOT STARTED — next up | — | — | — |
| 5. authStore.setUsername | ⬜ NOT STARTED | — | — | — |
| 6. useUpdateProfile hook | ⬜ NOT STARTED | — | — | — |
| 7. themeStore + ThemeProvider | ⬜ NOT STARTED | — | — | — |
| 8. NavUser component | ⬜ NOT STARTED | — | — | — |
| 9. Rewrite Sidebar.tsx | ⬜ NOT STARTED | — | — | — |
| 10. Wire SidebarProvider/Inset into AppLayout | ⬜ NOT STARTED | — | — | — |
| 11. ProfilePage + route | ⬜ NOT STARTED | — | — | — |

**To resume:** checkout `phase-1-sidebar-navuser-themeprovider`, confirm `git log --oneline -5` shows `c04ed22` as the latest Phase-1 commit, then continue with **Task 4** below using the subagent-driven-development process (implementer subagent with Task 4's full text + context → spec reviewer → code-quality reviewer → mark done → Task 5 → ...). No code for Tasks 4–11 has been written yet — only the plan text below describes what to do.

A parallel task tracker (TaskCreate/TaskUpdate, IDs #5–#15 mapping to Tasks 1–11) was also in use this session — recreate it if the tracker was reset, or just go off this table.

---

**Goal:** Replace the hand-rolled `Sidebar` with shadcn's icon-collapsible `Sidebar` primitives (built in Phase 0), add a `NavUser` dropdown (Settings/Profile/Logout) in its footer, add a minimal self-service `ProfilePage`, and scaffold a `ThemeProvider`/`themeStore` — no visible theme toggle yet (confirmed with user: light palette doesn't exist, so a toggle would be inert; ship the mechanism now, the toggle once light colors are designed).

**Architecture:** Frontend-only UI swap plus one small backend addition (self-service username/email update, mirroring the existing `ChangePassword` command exactly). No schema changes, no migration. `Sidebar`/`AppLayout` are mechanically restructured to the shadcn `SidebarProvider`/`Sidebar`/`SidebarInset` shape; `NavUser` and `ProfilePage` are new, small, single-purpose components.

**Tech Stack:** React + TypeScript, shadcn primitives from Phase 0 (`sidebar`, `avatar`, `dropdown-menu`, existing `alert-dialog`), Zustand (+persist) for `themeStore`, TanStack Query for the new mutation, ASP.NET Core + MediatR + FluentResults for the backend slice.

**Testing note:** This repo currently has **no test project for `apps/api`** and **no test files for `desktop-ui`** (`apps/api` has no `*Tests*.csproj`; `pnpm --filter desktop-ui test` reports "No test files found, exiting with code 1" — verified directly, not assumed). Standing up real test harnesses for both stacks is a cross-cutting concern bigger than this phase and isn't in the approved roadmap for Phase 1. Each task below substitutes "build/typecheck + targeted manual verification" for the failing-test/passing-test cycle. This mirrors exactly how Phase 0 was verified (and the user already accepted that approach there).

---

## File Structure

**Backend (new):**
- `apps/api/src/Application/Features/Users/UpdateProfile/UpdateProfileCommand.cs` — command + `Result<UserDto>`
- `apps/api/src/Application/Features/Users/UpdateProfile/UpdateProfileCommandHandler.cs` — validates, checks uniqueness excluding self, calls `User.UpdateProfile`, writes audit log

**Backend (modified):**
- `apps/api/src/Domain/Entities/User.cs` — add `UpdateProfile(string username, string email)` method (mirrors existing `ChangePassword`)
- `apps/api/src/Application/Interfaces/IUserRepository.cs` — `ExistsAsync` gains an optional `Guid? excludingUserId = null` param
- `apps/api/src/Infrastructure/Repositories/UserRepository.cs` — implement the exclusion in the EF query
- `apps/api/src/Api/Controllers/UsersController.cs` — add `PATCH /api/users/{id}` (new `UpdateProfileRequest` record, same error-mapping pattern as `ChangePassword`/`Deactivate`)

**Frontend (new):**
- `apps/desktop-ui/src/store/themeStore.ts` — persisted Zustand store, `theme: 'light' | 'dark'`, default `'dark'`
- `apps/desktop-ui/src/components/theme/ThemeProvider.tsx` — applies `.dark` class to `document.documentElement` based on the store
- `apps/desktop-ui/src/components/nav-user/NavUser.tsx` — Avatar + DropdownMenu (Settings/Profile/Logout), Logout confirm via existing `AlertDialog`
- `apps/desktop-ui/src/pages/profile/ProfilePage.tsx` — username/email form + change-password form

**Frontend (modified):**
- `apps/desktop-ui/src/components/sidebar/Sidebar.tsx` — rewritten on top of `@/components/ui/sidebar` (icon-collapsible variant), same `navItems` data
- `apps/desktop-ui/src/app/layout/AppLayout.tsx` — wrap in `SidebarProvider`/`SidebarInset`, add a thin header with `SidebarTrigger`
- `apps/desktop-ui/src/app/providers/index.tsx` — wrap children in the new `ThemeProvider`
- `apps/desktop-ui/src/app/router/index.tsx` — add `/profile` route
- `apps/desktop-ui/src/store/authStore.ts` — add `setUsername` action (so the sidebar/NavUser reflect a saved profile change immediately, no re-login needed)
- `apps/desktop-ui/src/features/users/useUsers.ts` — add `useUpdateProfile()` mutation hook (same file as the sibling `useChangePassword`/`useCreateUser`/etc.)

---

## Backend Tasks

### Task 1: `IUserRepository.ExistsAsync` gains an exclusion param

**Files:**
- Modify: `apps/api/src/Application/Interfaces/IUserRepository.cs`
- Modify: `apps/api/src/Infrastructure/Repositories/UserRepository.cs`

- [ ] **Step 1: Update the interface**

```csharp
// IUserRepository.cs
Task<bool> ExistsAsync(string username, string email, Guid? excludingUserId = null, CancellationToken ct = default);
```

- [ ] **Step 2: Update the implementation**

```csharp
// UserRepository.cs
public Task<bool> ExistsAsync(string username, string email, Guid? excludingUserId = null, CancellationToken ct = default) =>
    db.Users.AnyAsync(u => (u.Username == username || u.Email == email) && u.Id != excludingUserId, ct);
```

Note: when `excludingUserId` is `null`, `u.Id != null` is always true (Guid is never null), so the existing call site in `CreateUserCommandHandler` (which doesn't pass this param) behaves exactly as before — confirmed by reading current call site at `apps/api/src/Application/Features/Users/Create/CreateUserCommandHandler.cs:17`.

- [ ] **Step 3: Build to verify no call-site breakage**

Run: `cd apps/api && dotnet build`
Expected: build succeeds (optional param is backward-compatible — `CreateUserCommandHandler`'s existing 2-arg call still compiles).

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/Application/Interfaces/IUserRepository.cs apps/api/src/Infrastructure/Repositories/UserRepository.cs
git commit -m "Phase 1: add self-exclusion to IUserRepository.ExistsAsync"
```

---

### Task 2: `User.UpdateProfile` domain method

**Files:**
- Modify: `apps/api/src/Domain/Entities/User.cs`

- [ ] **Step 1: Add the method**

```csharp
public void UpdateProfile(string username, string email)
{
    Username = username;
    Email = email;
}
```

Place it next to the existing `ChangePassword`/`Deactivate`/`Activate` methods (after `ChangePassword`, before `LinkEmployee`).

- [ ] **Step 2: Build to verify**

Run: `cd apps/api && dotnet build`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/Domain/Entities/User.cs
git commit -m "Phase 1: add User.UpdateProfile domain method"
```

---

### Task 3: `UpdateProfileCommand` + handler

**Files:**
- Create: `apps/api/src/Application/Features/Users/UpdateProfile/UpdateProfileCommand.cs`
- Create: `apps/api/src/Application/Features/Users/UpdateProfile/UpdateProfileCommandHandler.cs`

- [ ] **Step 1: Write the command**

```csharp
using EnterpriseIT.Application.DTOs.Users;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.UpdateProfile;

public record UpdateProfileCommand(
    Guid UserId,
    string Username,
    string Email,
    Guid? RequestedById) : IRequest<Result<UserDto>>;
```

- [ ] **Step 2: Write the handler**

```csharp
using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.UpdateProfile;

public class UpdateProfileCommandHandler(
    IUserRepository repo,
    IAuditService audit) : IRequestHandler<UpdateProfileCommand, Result<UserDto>>
{
    public async Task<Result<UserDto>> Handle(UpdateProfileCommand request, CancellationToken ct)
    {
        var username = request.Username.Trim();
        var email = request.Email.Trim();

        if (username.Length == 0) return Result.Fail("Username is required.");
        if (email.Length == 0) return Result.Fail("Email is required.");

        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");

        if (await repo.ExistsAsync(username, email, request.UserId, ct))
            return Result.Fail("Username or email already in use.");

        user.UpdateProfile(username, email);
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("ProfileUpdated", "User", user.Id, request.RequestedById,
            $"username={user.Username}", ct);

        var loaded = await repo.GetByIdWithEmployeeAsync(user.Id, ct);
        return Result.Ok(new UserDto(
            loaded!.Id, loaded.Username, loaded.Email, loaded.IsActive,
            loaded.EmployeeId, loaded.Employee?.Name, loaded.CreatedAt));
    }
}
```

This mirrors `ChangePasswordCommandHandler` (validation → load → mutate → save → audit) and `CreateUserCommandHandler`'s re-load-and-map-to-DTO pattern exactly.

- [ ] **Step 3: Build to verify**

Run: `cd apps/api && dotnet build`
Expected: build succeeds, no missing-using errors.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/Application/Features/Users/UpdateProfile
git commit -m "Phase 1: add UpdateProfileCommand + handler"
```

---

### Task 4: `PATCH /api/users/{id}` endpoint

**Files:**
- Modify: `apps/api/src/Api/Controllers/UsersController.cs`

- [ ] **Step 1: Add the using and request record**

```csharp
using EnterpriseIT.Application.Features.Users.UpdateProfile;
```

```csharp
public record UpdateProfileRequest(string Username, string Email);
```

- [ ] **Step 2: Add the action**

```csharp
[HttpPatch("{id:guid}")]
public async Task<IActionResult> UpdateProfile(Guid id, [FromBody] UpdateProfileRequest body, CancellationToken ct)
{
    var requestedById = GetCallerId();
    var result = await sender.Send(new UpdateProfileCommand(id, body.Username, body.Email, requestedById), ct);
    if (result.IsFailed)
    {
        var error = result.Errors[0].Message;
        return error.Contains("not found") ? NotFound(new { error }) : BadRequest(new { error });
    }
    return Ok(result.Value);
}
```

Route doesn't collide with the existing `PATCH {id:guid}/password` — different templates.

- [ ] **Step 3: Build and manually verify against the running API**

Run: `cd apps/api && dotnet build`
Expected: build succeeds.

Run the API (`dotnet run` from `apps/api`) and manually exercise the endpoint once with a real token, e.g.:
```bash
curl -X PATCH http://localhost:5064/api/users/<your-user-id> \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"username":"<same-username>","email":"<same-email>"}'
```
Expected: `200 OK` with the updated `UserDto` body (no-op update since values are unchanged — confirms the endpoint round-trips without erroring on the "exclude self" uniqueness check).

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/Api/Controllers/UsersController.cs
git commit -m "Phase 1: add PATCH /api/users/{id} self-profile-update endpoint"
```

---

## Frontend Tasks

### Task 5: `authStore.setUsername`

**Files:**
- Modify: `apps/desktop-ui/src/store/authStore.ts`

- [ ] **Step 1: Add the action to the interface and implementation**

```ts
interface AuthState {
  token: string | null;
  userId: string | null;
  username: string | null;
  isAuthenticated: boolean;
  login: (token: string, username: string) => void;
  logout: () => void;
  setUsername: (username: string) => void;
}
```

```ts
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userId: null,
      username: null,
      isAuthenticated: false,
      login: (token, username) =>
        set({ token, userId: parseJwtUserId(token), username, isAuthenticated: true }),
      logout: () =>
        set({ token: null, userId: null, username: null, isAuthenticated: false }),
      setUsername: (username) => set({ username }),
    }),
    { name: 'enterprise-it-auth' },
  ),
);
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds (this is a pure additive change to the store interface).

- [ ] **Step 3: Commit**

```bash
git add apps/desktop-ui/src/store/authStore.ts
git commit -m "Phase 1: add authStore.setUsername"
```

---

### Task 6: `useUpdateProfile` hook

**Files:**
- Modify: `apps/desktop-ui/src/features/users/useUsers.ts`

- [ ] **Step 1: Add the hook**

```ts
export function useUpdateProfile() {
  const token = useAuthStore((s) => s.token);
  const setUsername = useAuthStore((s) => s.setUsername);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, username, email }: { id: string; username: string; email: string }) =>
      request<UserDto>(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify({ username, email }) }, token),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setUsername(u.username);
      toast.success('Profile updated');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to update profile'),
  });
}
```

Append after the existing `useChangePassword` export — same file, same patterns, no new imports needed (all of `useMutation`, `useQueryClient`, `toast`, `request`, `useAuthStore`, `UserDto` are already imported at the top of this file).

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add apps/desktop-ui/src/features/users/useUsers.ts
git commit -m "Phase 1: add useUpdateProfile hook"
```

---

### Task 7: `themeStore` + `ThemeProvider`

**Files:**
- Create: `apps/desktop-ui/src/store/themeStore.ts`
- Create: `apps/desktop-ui/src/components/theme/ThemeProvider.tsx`
- Modify: `apps/desktop-ui/src/app/providers/index.tsx`

- [ ] **Step 1: Write the store**

```ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Theme = 'light' | 'dark';

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

// Phase 1 scaffold only: no light palette exists yet (globals.css has dark
// values unconditionally in :root, no .dark/.light split). This store and
// the ThemeProvider below exist so a future phase can wire a real toggle
// without touching app shell files again. Default and only theme in active
// use today is 'dark'.
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'dark',
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'enterprise-it-theme' },
  ),
);
```

- [ ] **Step 2: Write the provider**

```tsx
import { useEffect, type ReactNode } from 'react';
import { useThemeStore } from '@/store/themeStore';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return <>{children}</>;
}
```

- [ ] **Step 3: Wire into `Providers`**

```tsx
// apps/desktop-ui/src/app/providers/index.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Toaster } from 'sonner';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme/ThemeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            style: { background: '#1e293b', border: '1px solid rgba(100,116,139,0.3)', color: '#e2e8f0' },
          }}
        />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
```

- [ ] **Step 4: Build + manual check**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

Run `pnpm --filter desktop-ui dev`, confirm the app renders identically to before (the `<html>` element now has a `class="dark"` attribute — inspect via devtools — but since `globals.css` doesn't define any `.dark`-scoped overrides yet, visuals are unchanged).

- [ ] **Step 5: Commit**

```bash
git add apps/desktop-ui/src/store/themeStore.ts apps/desktop-ui/src/components/theme/ThemeProvider.tsx apps/desktop-ui/src/app/providers/index.tsx
git commit -m "Phase 1: scaffold themeStore + ThemeProvider (no toggle UI yet)"
```

---

### Task 8: `NavUser` component

**Files:**
- Create: `apps/desktop-ui/src/components/nav-user/NavUser.tsx`

- [ ] **Step 1: Write the component**

```tsx
import { useNavigate } from 'react-router-dom';
import { Settings, User, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';

function initials(name: string | null) {
  if (!name) return '?';
  return name.slice(0, 2).toUpperCase();
}

export function NavUser() {
  const navigate = useNavigate();
  const { username, logout } = useAuthStore();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <Avatar size="sm">
                <AvatarFallback>{initials(username)}</AvatarFallback>
              </Avatar>
              <span className="truncate">{username}</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56">
            <DropdownMenuItem onClick={() => navigate('/profile')}>
              <User /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}>
                  <LogOut /> Logout
                </DropdownMenuItem>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Sign out?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You'll need to sign in again to access the app.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={logout}>Sign out</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
```

Note the `onSelect={(e) => e.preventDefault()}` on the Logout `DropdownMenuItem` — without it, Radix's dropdown closes and unmounts the `AlertDialogTrigger`'s child before the nested `AlertDialog` can open. This is the standard shadcn pattern for nesting an `AlertDialog` trigger inside a `DropdownMenuItem`.

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add apps/desktop-ui/src/components/nav-user/NavUser.tsx
git commit -m "Phase 1: add NavUser dropdown (Profile/Settings/Logout)"
```

---

### Task 9: Rewrite `Sidebar.tsx` on shadcn primitives

**Files:**
- Modify: `apps/desktop-ui/src/components/sidebar/Sidebar.tsx`

- [ ] **Step 1: Replace the file contents**

```tsx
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
```

Same `navItems` data as before (same routes/icons/labels — confirmed against current `apps/desktop-ui/src/components/sidebar/Sidebar.tsx:5-14`); the old inline `username`+logout-button footer block is replaced by `<NavUser />` (Task 8), which already covers logout.

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add apps/desktop-ui/src/components/sidebar/Sidebar.tsx
git commit -m "Phase 1: rewrite Sidebar on shadcn icon-collapsible primitives"
```

---

### Task 10: Wire `SidebarProvider`/`SidebarInset` into `AppLayout`

**Files:**
- Modify: `apps/desktop-ui/src/app/layout/AppLayout.tsx`

- [ ] **Step 1: Replace the file contents**

```tsx
import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useMachineHub } from '@/lib/signalr/machineHub';

export function AppLayout() {
  useMachineHub();

  return (
    <SidebarProvider>
      <Sidebar />
      <SidebarInset>
        <header className="flex items-center gap-2 border-b border-sidebar-border px-4 py-2">
          <SidebarTrigger />
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
```

- [ ] **Step 2: Build + full manual click-through**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

Run `pnpm --filter desktop-ui dev` (or `tauri dev`), log in, and verify:
- Sidebar renders with all 8 nav items, active route highlighted
- Collapse/expand via `SidebarTrigger` works (icon-only mode shows tooltips on hover)
- `NavUser` at the bottom opens the dropdown; Profile/Settings navigate correctly; Logout shows the confirm dialog and signs out on confirm
- Every existing page (`/dashboard`, `/machines`, `/employees`, `/inventory`, `/tasks`, `/users`, `/forms`, `/settings`) still renders inside `<Outlet />` without layout breakage

- [ ] **Step 3: Commit**

```bash
git add apps/desktop-ui/src/app/layout/AppLayout.tsx
git commit -m "Phase 1: wire SidebarProvider/SidebarInset into AppLayout"
```

---

### Task 11: `ProfilePage`

**Files:**
- Create: `apps/desktop-ui/src/pages/profile/ProfilePage.tsx`
- Modify: `apps/desktop-ui/src/app/router/index.tsx`

- [ ] **Step 1: Write the page**

```tsx
import { useEffect, useState, type FormEvent } from 'react';
import { User as UserIcon } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUsers, useUpdateProfile, useChangePassword } from '@/features/users/useUsers';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function ProfilePage() {
  const userId = useAuthStore((s) => s.userId);
  const { data: users } = useUsers();
  const self = users?.find((u) => u.id === userId);

  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (self) {
      setUsername(self.username);
      setEmail(self.email);
    }
  }, [self]);

  function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    updateProfile.mutate({ id: userId, username, email });
  }

  function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId || newPassword.length < 6) return;
    changePassword.mutate({ id: userId, newPassword });
    setNewPassword('');
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="flex items-center gap-3">
        <UserIcon size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-lg font-semibold">Profile</h1>
          <p className="text-sm text-muted-foreground">Update your account details</p>
        </div>
      </div>

      <form onSubmit={handleProfileSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>Your username and email</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="profile-username">Username</Label>
              <Input id="profile-username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <Input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </CardFooter>
        </Card>
      </form>

      <form onSubmit={handlePasswordSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>Choose a new password (min. 6 characters)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="profile-new-password">New password</Label>
              <Input
                id="profile-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? 'Updating…' : 'Update password'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
```

`useUsers`/`useChangePassword`/`useUpdateProfile` are all exported from the same `@/features/users/useUsers` file (Task 6 added the third one alongside the other two, which already existed).

- [ ] **Step 2: Add the route**

```tsx
// apps/desktop-ui/src/app/router/index.tsx
import { ProfilePage } from '@/pages/profile/ProfilePage';
// ...
<Route path="profile" element={<ProfilePage />} />
```
Add it next to the existing `<Route path="settings" element={<UserSettingsPage />} />` line.

- [ ] **Step 3: Build + manual verify**

Run: `pnpm --filter desktop-ui run vite:build`
Expected: succeeds.

Manually: navigate to Profile via `NavUser`, confirm current username/email are pre-filled, save a no-op change (same values) and confirm the success toast + that the sidebar's displayed username still matches afterward. Try a password update with a 6+ char password and confirm the success toast.

- [ ] **Step 4: Commit**

```bash
git add apps/desktop-ui/src/pages/profile/ProfilePage.tsx apps/desktop-ui/src/app/router/index.tsx
git commit -m "Phase 1: add ProfilePage (update username/email/password)"
```

---

## Final Verification

- [ ] `cd apps/api && dotnet build` — clean
- [ ] `pnpm --filter desktop-ui run vite:build` — clean
- [ ] Full manual click-through per Task 10/11's steps, plus: confirm every other existing page (Dashboard, Machines, Employees, Inventory, Tasks, Users, Forms, Settings) still renders correctly inside the new `AppLayout`/`SidebarInset` shell — this is the actual regression surface of this phase, since `AppLayout` wraps every route.
- [ ] `git log --oneline` on the branch shows one commit per task above (11 commits total for Tasks 1–11)

---

## Self-Review Notes

- **Spec coverage:** every Phase 1 roadmap bullet is covered — shadcn `Sidebar` swap (Task 9–10), `NavUser` with Settings/Profile/Logout (Task 8), `ThemeProvider` backed by persisted Zustand (Task 7, scaffold-only per user decision), `ProfilePage` reusing `ChangePassword` (Task 11, reuses `useChangePassword` directly; new `UpdateProfileCommand` added since no prior endpoint existed for username/email self-update).
- **Type consistency:** `UserDto` shape (`id, username, email, isActive, employeeId, employeeName, createdAt`) is unchanged end-to-end; `UpdateProfileCommand`/`Handler` return the same `Result<UserDto>` shape as `CreateUserCommandHandler` for consistency.
- **No placeholders:** every step has real, complete code.
