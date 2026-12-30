import { LoadingState, ErrorState } from '@/components/PageState';
import { ConfirmDialog, useDiscardGuard } from '@/components/ConfirmDialog';
import { useState } from 'react';
import { Plus, KeyRound, UserX, UserCheck, ShieldCheck, RefreshCw } from 'lucide-react';
import { ROLE_NAMES } from '@/lib/permissions';
import { useUsers, useCreateUser, useActivateUser, useSetUserRole, useDeactivateUser, useChangePassword } from '@/features/users/useUsers';
import { useEmployees } from '@/features/employees/useEmployees';
import { useAuthStore } from '@/store/authStore';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Role, UserDto } from '@enterprise-it/shared';

export function UsersPage() {
  const { data: users = [], isLoading, isLoadingError: isError, error, refetch, isFetching } = useUsers();
  const currentUserId = useAuthStore((s) => s.userId);
  const activate = useActivateUser();
  const deactivate = useDeactivateUser();
  const setRole = useSetUserRole();

  const [showCreate, setShowCreate]             = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<UserDto | null>(null);
  const [passwordTarget, setPasswordTarget]     = useState<UserDto | null>(null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Users</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{isLoading || isError ? '\u00A0' : <>{users.length} account{users.length !== 1 ? 's' : ''}</>}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={() => setShowCreate(true)}>
            <Plus size={13} /> New User
          </Button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? <LoadingState what="users" /> : isError ? <ErrorState what="users" error={error} onRetry={refetch} /> : (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Username</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Email</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Role</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Created</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{u.username}</span>
                      {u.id === currentUserId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-blue-900/40 text-blue-400 border-blue-700/40">you</span>
                      )}
                    </div>
                    {u.employeeName && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{u.employeeName}</p>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">{u.email}</TableCell>
                  <TableCell className="px-4 py-3">
                    {u.id === currentUserId ? <span className="text-xs">{ROLE_NAMES[u.role]}</span> : (
                      <RoleSelect label={`Role of ${u.username}`} value={u.role} disabled={setRole.isPending} onChange={(role) => setRole.mutate({ id: u.id, role })} />
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {u.isActive ? (
                      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                        <ShieldCheck size={12} /> Active
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Deactivated</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-blue-400 hover:bg-blue-900/20"
                        onClick={() => setPasswordTarget(u)}
                        title="Change password"
                      >
                        <KeyRound size={13} />
                      </Button>
                      {!u.isActive && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-emerald-400" disabled={activate.isPending}
                          onClick={() => activate.mutate(u.id)} title="Let this user sign in again">
                          <UserCheck size={13} />
                        </Button>
                      )}
                      {u.id !== currentUserId && u.isActive && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-900/20"
                          onClick={() => setDeactivateTarget(u)}
                          title="Deactivate user"
                        >
                          <UserX size={13} />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create user dialog */}
      {showCreate && (
        <CreateUserDialog onClose={() => setShowCreate(false)} />
      )}

      {/* Change password dialog */}
      {passwordTarget && (
        <ChangePasswordDialog user={passwordTarget} onClose={() => setPasswordTarget(null)} />
      )}

      <ConfirmDialog open={!!deactivateTarget} onClose={() => setDeactivateTarget(null)} title={`Deactivate ${deactivateTarget?.username}?`} action="Deactivate"
        onConfirm={() => deactivate.mutateAsync(deactivateTarget!.id)}>
        They are signed out at once and cannot sign in until you turn them back on.
      </ConfirmDialog>
    </div>
  );
}

function RoleSelect({ id, label, value, disabled, onChange }: { id?: string; label?: string; value: Role; disabled?: boolean; onChange: (role: Role) => void }) {
  return (
    <select id={id} aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as Role)}
      className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {(Object.keys(ROLE_NAMES) as Role[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
    </select>
  );
}

// ── Create user dialog ─────────────────────────────────────────────────────────
function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateUser();
  const { data: allEmployees = [] } = useEmployees();
  const itEmployees = allEmployees.filter((e) => e.department?.toLowerCase() === 'it');

  const [username, setUsername]     = useState('');
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [role, setRole]             = useState<Role>('Viewer');
  const [employeeId, setEmployeeId] = useState<string>('');
  const [error, setError]           = useState('');

  const { requestClose, discardDialog } = useDiscardGuard(() => !!(username || email || password), onClose);

  async function handleSubmit() {
    setError('');
    if (!username.trim() || !email.trim() || !password) { setError('All fields are required.'); return; }
    try {
      await create.mutateAsync({
        username: username.trim(),
        email: email.trim(),
        password,
        role,
        employeeId: employeeId || null,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create user');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !create.isPending) requestClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New User</DialogTitle>
          <DialogDescription>Create a new login account and link it to an IT employee.</DialogDescription>
        </DialogHeader>
        <form id="create-user" className="space-y-3" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="users-username" className="text-xs text-muted-foreground block mb-1">Username</Label>
            <Input id="users-username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)}
              className="text-xs" placeholder="e.g. jsmith" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-email" className="text-xs text-muted-foreground block mb-1">Email</Label>
            <Input id="users-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="text-xs" placeholder="e.g. j.smith@company.com" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-password" className="text-xs text-muted-foreground block mb-1">Password</Label>
            <Input id="users-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-role" className="text-xs text-muted-foreground block mb-1">Role</Label>
            <RoleSelect id="users-role" value={role} onChange={setRole} />
            <p className="text-xs text-muted-foreground">Admin: everything. IT Staff: PCs, tasks, inventory, floor plans. Viewer: look only.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-employee" className="text-xs text-muted-foreground block mb-1">Employee</Label>
            <select id="users-employee"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">— select —</option>
              {itEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.name}{emp.email ? ` (${emp.email})` : ''}</option>
              ))}
            </select>
            {itEmployees.length === 0 && (
              <p className="text-xs text-muted-foreground">No IT department employees found. Add employees with department "IT" first.</p>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={requestClose}>Cancel</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" type="submit" form="create-user" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create'}
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}

// ── Change password dialog ─────────────────────────────────────────────────────
function ChangePasswordDialog({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const change = useChangePassword();
  const ownAccount = useAuthStore((s) => s.userId) === user.id;
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [error, setError]       = useState('');

  const { requestClose, discardDialog } = useDiscardGuard(() => !!(password || confirm), onClose);

  async function handleSubmit() {
    setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (password !== confirm)  { setError('Passwords do not match.'); return; }
    try {
      await change.mutateAsync({ id: user.id, newPassword: password, currentPassword: ownAccount ? current : undefined });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update password');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !change.isPending) requestClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>Set a new password for <span className="font-medium text-foreground">{user.username}</span>.</DialogDescription>
        </DialogHeader>
        <form id="change-password" className="space-y-3" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
          <div className="space-y-1.5">
            {ownAccount && (
              <>
                <Label htmlFor="users-current-password" className="text-xs text-muted-foreground block mb-1">Current password</Label>
                <Input id="users-current-password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="text-xs" />
              </>
            )}
            <Label htmlFor="users-new-password" className="text-xs text-muted-foreground block mb-1">New password</Label>
            <Input id="users-new-password" autoFocus type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="users-confirm-password" className="text-xs text-muted-foreground block mb-1">Confirm password</Label>
            <Input id="users-confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              className="text-xs" placeholder="Repeat password" />
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={requestClose}>Cancel</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" type="submit" form="change-password" disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
