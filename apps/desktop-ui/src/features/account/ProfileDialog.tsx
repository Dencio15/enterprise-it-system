import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, UserRound } from 'lucide-react';
import { useDiscardGuard } from '@/components/ConfirmDialog';
import { ErrorState, LoadingState } from '@/components/PageState';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUsers, useUpdateProfile, useChangePassword } from '@/features/users/useUsers';
import { ROLE_NAMES } from '@/lib/permissions';
import { useAuthStore } from '@/store/authStore';
import { PasswordInput } from './PasswordInput';

export function ProfileDialog({ onClose }: { onClose: () => void }) {
  const userId = useAuthStore((s) => s.userId);
  const { data: users, isLoading, isLoadingError, error, refetch } = useUsers();
  const self = users?.find((u) => u.id === userId);
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');

  useEffect(() => {
    if (self) {
      setUsername(self.username);
      setEmail(self.email);
    }
  }, [self]);

  const changed = !!self && (username !== self.username || email !== self.email);
  const mismatch = !!again && again !== password;
  const busy = updateProfile.isPending || changePassword.isPending;
  const { requestClose, discardDialog } = useDiscardGuard(() => changed || !!(current || password || again), onClose);

  function saveAccount(e: FormEvent) {
    e.preventDefault();
    if (userId) updateProfile.mutate({ id: userId, username: username.trim(), email: email.trim() });
  }

  function savePassword(e: FormEvent) {
    e.preventDefault();
    if (!userId || password !== again) return;
    changePassword.mutate({ id: userId, newPassword: password, currentPassword: current }, {
      onSuccess: () => { setCurrent(''); setPassword(''); setAgain(''); },
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
      <DialogContent className="max-w-md">
        <div className="flex items-center gap-4 pr-8">
          <Avatar className="w-12 h-12 rounded-xl">
            <AvatarFallback className="text-base font-semibold text-blue-300 rounded-xl bg-primary/25">{(self?.username ?? '?').slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <DialogTitle className="truncate">{self?.username ?? 'Profile'}</DialogTitle>
            <DialogDescription className="mt-1.5 truncate">{self ? `${ROLE_NAMES[self.role]}${self.employeeName ? ` · ${self.employeeName}` : ''}` : 'Your account'}</DialogDescription>
          </div>
        </div>

        {isLoading ? <LoadingState what="your profile" /> : isLoadingError ? <ErrorState what="your profile" error={error} onRetry={refetch} /> : (
          <Tabs defaultValue="account" className="gap-5">
            <TabsList className="w-full">
              <TabsTrigger value="account"><UserRound /> Account</TabsTrigger>
              <TabsTrigger value="password"><KeyRound /> Password</TabsTrigger>
            </TabsList>

            <TabsContent value="account">
              <form onSubmit={saveAccount} className="space-y-4">
                <Field id="profile-username" label="Username"><Input id="profile-username" autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></Field>
                <Field id="profile-email" label="Email"><Input id="profile-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
                <p className="text-xs text-muted-foreground">Only an admin can change your role.</p>
                <DialogFooter>
                  <Button type="button" variant="ghost" disabled={busy} onClick={requestClose}>Close</Button>
                  <Button type="submit" disabled={busy || !changed}>{updateProfile.isPending ? 'Saving…' : 'Save changes'}</Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="password">
              <form onSubmit={savePassword} className="space-y-4">
                <Field id="profile-current-password" label="Current password"><PasswordInput id="profile-current-password" autoFocus autoComplete="current-password" required value={current} onChange={setCurrent} /></Field>
                <Field id="profile-new-password" label="New password" hint="At least 6 characters"><PasswordInput id="profile-new-password" autoComplete="new-password" minLength={6} required value={password} onChange={setPassword} /></Field>
                <Field id="profile-new-password-again" label="New password again"><PasswordInput id="profile-new-password-again" autoComplete="new-password" required value={again} onChange={setAgain} /></Field>
                {mismatch && <p role="alert" className="text-sm text-red-400">The two new passwords are not the same.</p>}
                <DialogFooter>
                  <Button type="button" variant="ghost" disabled={busy} onClick={requestClose}>Close</Button>
                  <Button type="submit" disabled={busy || !current || password.length < 6 || password !== again}>{changePassword.isPending ? 'Updating…' : 'Update password'}</Button>
                </DialogFooter>
              </form>
            </TabsContent>
          </Tabs>
        )}
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between"><Label htmlFor={id}>{label}</Label>{hint && <span className="text-xs text-muted-foreground">{hint}</span>}</div>
      {children}
    </div>
  );
}
