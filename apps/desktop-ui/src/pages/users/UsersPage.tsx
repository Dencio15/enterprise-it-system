import { useState, useMemo } from 'react';
import { Plus, KeyRound, UserX, ShieldCheck, RefreshCw, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useUsers, useCreateUser, useDeactivateUser, useChangePassword } from '@/features/users/useUsers';
import { useEmployees } from '@/features/employees/useEmployees';
import { useAuthStore } from '@/store/authStore';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { TableToolbar } from '@/components/shared/TableToolbar';
import { cn } from '@/lib/utils';
import type { UserDto } from '@enterprise-it/shared';

export function UsersPage() {
  const { data: users = [], isLoading, refetch, isFetching } = useUsers();
  const currentUserId = useAuthStore((s) => s.userId);

  const [showCreate, setShowCreate]             = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<UserDto | null>(null);
  const [passwordTarget, setPasswordTarget]     = useState<UserDto | null>(null);
  const [search, setSearch]                     = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return users;
    return users.filter(u =>
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.employeeName ?? '').toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        subtitle={search ? `${filtered.length} of ${users.length} accounts` : `${users.length} account${users.length !== 1 ? 's' : ''}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
            </Button>
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus size={13} /> New User
            </Button>
          </div>
        }
      />

      {/* Summary count strip */}
      {!isLoading && (
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total',           value: users.length,                                     color: 'text-foreground'  },
            { label: 'Active',          value: users.filter(u => u.isActive).length,             color: 'text-emerald-400' },
            { label: 'Inactive',        value: users.filter(u => !u.isActive).length,            color: 'text-red-400'     },
            { label: 'Linked Employee', value: users.filter(u => !!u.employeeId).length,         color: 'text-blue-400'    },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-card rounded-lg border border-border px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn('text-xl font-semibold mt-0.5', color)}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search toolbar */}
      <TableToolbar search={search} onSearch={setSearch} placeholder="Search by username, email, or employee…" />

      {/* Table / empty states */}
      {isLoading && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </div>
      )}
      {!isLoading && filtered.length === 0 && users.length === 0 && (
        <EmptyState icon={Users} heading="No users yet." />
      )}
      {!isLoading && filtered.length === 0 && users.length > 0 && (
        <EmptyState icon={Users} heading={`No results for "${search}"`} />
      )}
      {!isLoading && filtered.length > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Username</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Email</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Created</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center shrink-0 uppercase">
                        {u.username.slice(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-foreground">{u.username}</span>
                          {u.id === currentUserId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-blue-900/40 text-blue-400 border-blue-700/40">you</span>
                          )}
                        </div>
                        {u.employeeName && (
                          <p className="text-[10px] text-muted-foreground mt-0.5">{u.employeeName}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">{u.email}</TableCell>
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

      {/* Deactivate confirm dialog */}
      <AlertDialog open={!!deactivateTarget} onOpenChange={(open) => { if (!open) setDeactivateTarget(null); }}>
        <DeactivateAlert user={deactivateTarget} onClose={() => setDeactivateTarget(null)} />
      </AlertDialog>
    </div>
  );
}

// ── Create user dialog ─────────────────────────────────────────────────────────
function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateUser();
  const { data: allEmployees = [] } = useEmployees();
  const itEmployees = allEmployees.filter((e) => e.departmentName?.toLowerCase() === 'it');

  const [username, setUsername]     = useState('');
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [employeeId, setEmployeeId] = useState<string>('none');
  const [error, setError]           = useState('');

  async function handleSubmit() {
    setError('');
    if (!username.trim() || !email.trim() || !password) { setError('All fields are required.'); return; }
    try {
      await create.mutateAsync({
        username: username.trim(),
        email: email.trim(),
        password,
        employeeId: employeeId === 'none' || !employeeId ? null : employeeId,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create user');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>New User</DialogTitle>
          <DialogDescription>Create a new login account and link it to an IT employee.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">Username</Label>
            <Input autoFocus value={username} onChange={(e) => setUsername(e.target.value)}
              className="text-xs" placeholder="e.g. jsmith" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="text-xs" placeholder="e.g. j.smith@company.com" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">Password</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
              className="text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">Employee</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger className="text-xs h-8">
                <SelectValue placeholder="— select employee —" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— none —</SelectItem>
                {itEmployees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.name}{emp.phone ? ` (${emp.phone})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {itEmployees.length === 0 && (
              <p className="text-xs text-muted-foreground">No IT department employees found. Add employees with department "IT" first.</p>
            )}
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Change password dialog ─────────────────────────────────────────────────────
function ChangePasswordDialog({ user, onClose }: { user: UserDto; onClose: () => void }) {
  const change = useChangePassword();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [error, setError]       = useState('');

  async function handleSubmit() {
    setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (password !== confirm)  { setError('Passwords do not match.'); return; }
    try {
      await change.mutateAsync({ id: user.id, newPassword: password });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update password');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>Set a new password for <span className="font-medium text-foreground">{user.username}</span>.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">New password</Label>
            <Input autoFocus type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground block mb-1">Confirm password</Label>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
              className="text-xs" placeholder="Repeat password" />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={handleSubmit} disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Deactivate alert ───────────────────────────────────────────────────────────
function DeactivateAlert({ user, onClose }: { user: UserDto | null; onClose: () => void }) {
  const deactivate = useDeactivateUser();

  async function handleConfirm() {
    if (!user) return;
    await deactivate.mutateAsync(user.id);
    onClose();
  }

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Deactivate User</AlertDialogTitle>
        <AlertDialogDescription>
          Deactivate <span className="font-medium text-foreground">{user?.username}</span>?
          They will no longer be able to log in. This can be reversed from the database if needed.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
        <AlertDialogAction
          onClick={handleConfirm}
          disabled={deactivate.isPending}
          className="bg-red-600 hover:bg-red-500 focus:ring-red-600"
        >
          {deactivate.isPending ? 'Deactivating…' : 'Deactivate'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
