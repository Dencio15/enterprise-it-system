import { useState, type FormEvent } from 'react';
import type { Role } from '@enterprise-it/shared';
import { useDiscardGuard } from '@/components/ConfirmDialog';
import { Dropdown } from '@/components/Dropdown';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/features/account/PasswordInput';
import { useEmployees } from '@/features/employees/useEmployees';
import { ROLE_NAMES } from '@/lib/permissions';
import { useCreateUser, useUsers } from './useUsers';

export function RoleSelect({ id, label, value, disabled, onChange }: { id?: string; label?: string; value: Role; disabled?: boolean; onChange: (role: Role) => void }) {
  return (
    <Dropdown id={id} label={label} value={value} disabled={disabled} onChange={(role) => onChange(role as Role)} options={Object.entries(ROLE_NAMES)} />
  );
}

/** Every account belongs to one employee. Choosing the person fills in the rest. */
export function CreateUserDialog({ employeeId: given, onClose }: { employeeId?: string; onClose: () => void }) {
  const create = useCreateUser();
  const { data: employees = [] } = useEmployees();
  const { data: users = [] } = useUsers();
  const free = employees.filter((e) => e.isActive && !users.some((u) => u.employeeId === e.id));

  const suggest = (id: string) => {
    const e = employees.find((x) => x.id === id);
    return { username: e ? `${e.firstName}.${e.lastName}`.toLowerCase().replace(/[^a-z0-9.]/g, '') : '', email: e?.email ?? '' };
  };
  const [employeeId, setEmployeeId] = useState(given ?? '');
  const [{ username, email }, setAccount] = useState(() => suggest(given ?? ''));
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('Agent');
  const [error, setError] = useState('');
  const { requestClose, discardDialog } = useDiscardGuard(() => !!password || employeeId !== (given ?? ''), onClose);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await create.mutateAsync({ username: username.trim(), email: email.trim(), password, role, employeeId });
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'The user could not be created.'); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !create.isPending) requestClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New user</DialogTitle>
          <DialogDescription>An account to sign in, for one of your employees.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="users-employee">Employee</Label>
            <Dropdown id="users-employee" autoFocus={!given} disabled={!!given} value={employeeId} onChange={(id) => { setEmployeeId(id); setAccount(suggest(id)); }}
              options={[['', 'Choose a person'], ...(given ? employees.filter((e) => e.id === given) : free).map((e) => [e.id, e.department ? `${e.name}, ${e.department}` : e.name] as const)]} />
            {!given && free.length === 0 && <p className="text-xs text-muted-foreground">Every active employee has an account already. Add the employee first.</p>}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="users-username">Username</Label><Input id="users-username" required autoComplete="off" value={username} onChange={(e) => setAccount({ username: e.target.value, email })} /></div>
            <div className="space-y-1.5"><Label htmlFor="users-role">Role</Label><RoleSelect id="users-role" value={role} onChange={setRole} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="users-email">Email</Label><Input id="users-email" type="email" required autoComplete="off" value={email} onChange={(e) => setAccount({ username, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="users-password">First password</Label><PasswordInput id="users-password" required minLength={6} autoComplete="new-password" value={password} onChange={setPassword} placeholder="At least 6 characters" /></div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={create.isPending} onClick={requestClose}>Cancel</Button>
            <Button type="submit" disabled={create.isPending || !employeeId}>{create.isPending ? 'Creating…' : 'Create user'}</Button>
          </DialogFooter>
        </form>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
