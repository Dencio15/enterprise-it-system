import { useState } from 'react';
import { Plus, KeyRound, UserX, ShieldCheck, RefreshCw, Users } from 'lucide-react';
import { useUsers, useCreateUser, useDeactivateUser, useChangePassword } from '@/features/users/useUsers';
import { useAuthStore } from '@/store/authStore';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import type { UserDto } from '@enterprise-it/shared';

export function UsersPage() {
  const { data: users = [], isLoading, refetch, isFetching } = useUsers();
  const currentUserId = useAuthStore((s) => s.userId);

  const [showCreate, setShowCreate]             = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<UserDto | null>(null);
  const [passwordTarget, setPasswordTarget]     = useState<UserDto | null>(null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Users</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">
            {users.length} account{users.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} />
            New User
          </Button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-[hsl(var(--muted-foreground))]">
          <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-[hsl(var(--muted-foreground))]">
          <Users size={32} className="opacity-20" />
          <p className="text-sm">No users yet.</p>
        </div>
      ) : (
        <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30">
                <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Username</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Email</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(var(--border))]/50">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[hsl(var(--accent))]/40 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{u.username}</span>
                      {u.id === currentUserId && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">you</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[hsl(var(--muted-foreground))] text-xs">{u.email}</td>
                  <td className="px-4 py-3">
                    {u.isActive ? (
                      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                        <ShieldCheck size={12} /> Active
                      </span>
                    ) : (
                      <span className="text-xs text-[hsl(var(--muted-foreground))]/50">Deactivated</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-[hsl(var(--muted-foreground))]">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost" size="sm"
                        className="h-7 w-7 p-0"
                        title="Change password"
                        onClick={() => setPasswordTarget(u)}
                      >
                        <KeyRound size={13} />
                      </Button>
                      {u.id !== currentUserId && u.isActive && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-7 w-7 p-0 text-red-400 hover:text-red-400 hover:bg-red-500/10"
                          title="Deactivate user"
                          onClick={() => setDeactivateTarget(u)}
                        >
                          <UserX size={13} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create user dialog */}
      {showCreate && <CreateUserDialog onClose={() => setShowCreate(false)} />}

      {/* Change password dialog */}
      {passwordTarget && <ChangePasswordDialog user={passwordTarget} onClose={() => setPasswordTarget(null)} />}

      {/* Deactivate confirm */}
      <AlertDialog open={!!deactivateTarget} onOpenChange={(open) => { if (!open) setDeactivateTarget(null); }}>
        <DeactivateAlert user={deactivateTarget} onClose={() => setDeactivateTarget(null)} />
      </AlertDialog>
    </div>
  );
}

// ── Create user dialog ────────────────────────────────────────────────────────
function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateUser();
  const [username, setUsername] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');

  async function handleSubmit() {
    setError('');
    if (!username.trim() || !email.trim() || !password) { setError('All fields are required.'); return; }
    try {
      await create.mutateAsync({ username: username.trim(), email: email.trim(), password });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create user');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New User</DialogTitle>
          <DialogDescription>Create a new login account.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cu-username">Username</Label>
            <Input
              id="cu-username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. jsmith"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-email">Email</Label>
            <Input
              id="cu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. j.smith@company.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cu-password">Password</Label>
            <Input
              id="cu-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
            />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Change password dialog ────────────────────────────────────────────────────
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>
            Set a new password for <span className="font-medium text-[hsl(var(--foreground))]">{user.username}</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cp-new">New password</Label>
            <Input
              id="cp-new"
              autoFocus
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cp-confirm">Confirm password</Label>
            <Input
              id="cp-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
            />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Deactivate alert ──────────────────────────────────────────────────────────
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
          Deactivate <span className="font-medium text-[hsl(var(--foreground))]">{user?.username}</span>?
          They will no longer be able to log in.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
        <AlertDialogAction
          onClick={handleConfirm}
          disabled={deactivate.isPending}
          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
        >
          {deactivate.isPending ? 'Deactivating…' : 'Deactivate'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
