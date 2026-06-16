import { useState } from 'react';
import { Plus, KeyRound, UserX, ShieldCheck, RefreshCw, Users } from 'lucide-react';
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
          <h1 className="text-lg font-semibold text-slate-100">Users</h1>
          <p className="text-sm text-slate-500 mt-0.5">{users.length} account{users.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-surface-raised border border-slate-700/50 hover:border-slate-600 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            <Plus size={13} />
            New User
          </button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
        </div>
      ) : users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500">
          <Users size={32} className="text-slate-700" />
          <p className="text-sm">No users yet.</p>
        </div>
      ) : (
        <div className="bg-surface-raised border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Username</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Email</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-200 font-medium">{u.username}</span>
                      {u.id === currentUserId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-blue-900/40 text-blue-400 border-blue-700/40">you</span>
                      )}
                    </div>
                    {u.employeeName && (
                      <p className="text-[10px] text-slate-500 mt-0.5">{u.employeeName}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{u.email}</td>
                  <td className="px-4 py-3">
                    {u.isActive ? (
                      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                        <ShieldCheck size={12} /> Active
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Deactivated</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setPasswordTarget(u)}
                        title="Change password"
                        className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-blue-900/20 rounded-lg transition-colors"
                      >
                        <KeyRound size={13} />
                      </button>
                      {u.id !== currentUserId && u.isActive && (
                        <button
                          onClick={() => setDeactivateTarget(u)}
                          title="Deactivate user"
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                          <UserX size={13} />
                        </button>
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
  const itEmployees = allEmployees.filter((e) => e.department?.toLowerCase() === 'it');

  const [username, setUsername]     = useState('');
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [employeeId, setEmployeeId] = useState<string>('');
  const [error, setError]           = useState('');

  async function handleSubmit() {
    setError('');
    if (!username.trim() || !email.trim() || !password) { setError('All fields are required.'); return; }
    try {
      await create.mutateAsync({
        username: username.trim(),
        email: email.trim(),
        password,
        employeeId: employeeId || null,
      });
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
          <DialogDescription>Create a new login account and link it to an IT employee.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Username</label>
            <input autoFocus value={username} onChange={(e) => setUsername(e.target.value)}
              className="input-base w-full text-xs" placeholder="e.g. jsmith" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="input-base w-full text-xs" placeholder="e.g. j.smith@company.com" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
              className="input-base w-full text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Linked IT Employee <span className="text-slate-600">(optional)</span></label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="input-base w-full text-xs"
            >
              <option value="">— None —</option>
              {itEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.name}{emp.email ? ` (${emp.email})` : ''}</option>
              ))}
            </select>
            {itEmployees.length === 0 && (
              <p className="text-xs text-slate-600">No IT department employees found. Add employees with department "IT" first.</p>
            )}
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <button onClick={onClose} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={create.isPending}
            className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-40">
            {create.isPending ? 'Creating…' : 'Create'}
          </button>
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>Set a new password for <span className="text-slate-200 font-medium">{user.username}</span>.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">New password</label>
            <input autoFocus type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="input-base w-full text-xs" placeholder="Min. 6 characters" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Confirm password</label>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
              className="input-base w-full text-xs" placeholder="Repeat password" />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
        <DialogFooter>
          <button onClick={onClose} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={change.isPending}
            className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-40">
            {change.isPending ? 'Saving…' : 'Save'}
          </button>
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
          Deactivate <span className="text-slate-200 font-medium">{user?.username}</span>?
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
