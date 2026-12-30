import { PageHeader, SearchBox, TableCard, TH, useOpenFromLink } from '@/components/ListPage';
import { Badge } from '@/components/ui/badge';
import { Pagination, usePages } from '@/components/Pagination';
import { LoadingState, ErrorState } from '@/components/PageState';
import { ConfirmDialog, useDiscardGuard } from '@/components/ConfirmDialog';
import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { ROLE_NAMES } from '@/lib/permissions';
import { useUsers, useActivateUser, useSetUserRole, useDeactivateUser, useChangePassword } from '@/features/users/useUsers';
import { CreateUserDialog, RoleSelect } from '@/features/users/CreateUserDialog';
import { useAuthStore } from '@/store/authStore';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { UserDto } from '@enterprise-it/shared';

export function UsersPage() {
  const { data: users = [], isLoading, isLoadingError: isError, error, refetch, isFetching } = useUsers();
  const currentUserId = useAuthStore((s) => s.userId);
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const filtered = users.filter((u) => [u.username, u.email, u.employeeName, ROLE_NAMES[u.role]].some((v) => v?.toLowerCase().includes(q)));
  const { rows, pager } = usePages(filtered, search);
  const activate = useActivateUser();
  const deactivate = useDeactivateUser();
  const setRole = useSetUserRole();

  const [showCreate, setShowCreate]             = useState(false);
  useOpenFromLink(() => setShowCreate(true));
  const [deactivateTarget, setDeactivateTarget] = useState<UserDto | null>(null);
  const [passwordTarget, setPasswordTarget]     = useState<UserDto | null>(null);

  return (
    <div>
      <PageHeader title="Users" description="Who can sign in, and what they are allowed to do">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} /> New user
          </Button>
      </PageHeader>

      {users.length > 0 && <div className="mb-4"><SearchBox value={search} onChange={setSearch} placeholder="Search name, email or role…" label="Search users" /></div>}

      {/* Table */}
      {isLoading ? <LoadingState what="users" /> : isError ? <ErrorState what="users" error={error} onRetry={refetch} /> : (
        <div>
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={`${TH} w-[20%]`}>Username</TableHead>
                <TableHead className={`${TH} w-[22%]`}>Email</TableHead>
                <TableHead className={`${TH} w-[16%]`}>Role</TableHead>
                <TableHead className={`${TH} w-[12%]`}>Status</TableHead>
                <TableHead className={`${TH} w-[11%]`}>Created</TableHead>
                <TableHead className={`${TH} w-[19%] text-right`}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">No matches for "{search}"</TableCell></TableRow>}
              {rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{u.username}</span>
                      {u.id === currentUserId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-blue-900/40 text-blue-400 border-blue-700/40">you</span>
                      )}
                    </div>
                    <p className="text-xs truncate text-muted-foreground">{u.employeeName ?? 'No employee'}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">{u.email}</TableCell>
                  <TableCell className="px-4 py-3">
                    {u.id === currentUserId ? <span className="text-xs">{ROLE_NAMES[u.role]}</span> : (
                      <RoleSelect label={`Role of ${u.username}`} value={u.role} disabled={setRole.isPending} onChange={(role) => setRole.mutate({ id: u.id, role })} />
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge className={`rounded-full border h-auto ${u.isActive ? 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30' : 'bg-red-900/30 text-red-400 border-red-700/30'}`}>
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="outline" size="xs" aria-label={`Change the password of ${u.username}`} onClick={() => setPasswordTarget(u)}>Password</Button>
                      {!u.isActive && <Button variant="ghost" size="xs" className="text-emerald-400 hover:text-emerald-300" disabled={activate.isPending} onClick={() => activate.mutate(u.id)}>Activate</Button>}
                      {u.id !== currentUserId && u.isActive && <Button variant="ghost" size="xs" className="text-red-400 hover:text-red-300" onClick={() => setDeactivateTarget(u)}>Deactivate</Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
        <Pagination {...pager} />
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
          <DialogTitle>Change password</DialogTitle>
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
          <Button size="sm" type="submit" form="change-password" disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
