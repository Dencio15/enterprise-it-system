import { useEffect, useState, type FormEvent } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useUsers, useUpdateProfile, useChangePassword } from '@/features/users/useUsers';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ProfilePage() {
  const userId = useAuthStore((s) => s.userId);
  const { data: users } = useUsers();
  const self = users?.find((u) => u.id === userId);

  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  // Account form state
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Password form state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (self) {
      setUsername(self.username);
      setEmail(self.email);
    }
  }, [self]);

  const profileDirty = username !== (self?.username ?? '') || email !== (self?.email ?? '');

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    try {
      await updateProfile.mutateAsync({ id: userId, username, email });
      setProfileMsg({ ok: true, text: 'Account updated.' });
    } catch {
      setProfileMsg({ ok: false, text: 'Update failed. Try again.' });
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId || newPassword.length < 6 || newPassword !== confirmPassword) return;
    try {
      await changePassword.mutateAsync({ id: userId, newPassword });
      setPasswordMsg({ ok: true, text: 'Password updated.' });
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPasswordMsg({ ok: false, text: 'Update failed. Try again.' });
    }
  }

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 rounded-full bg-primary/10 text-primary text-lg font-bold flex items-center justify-center shrink-0 uppercase border border-primary/20">
          {self?.username?.slice(0, 2) ?? '??'}
        </div>
        <div>
          <h1 className="text-xl font-semibold text-foreground">{self?.username ?? '—'}</h1>
          <p className="text-sm text-muted-foreground">{self?.email ?? '—'}</p>
          <Badge variant="outline" className="mt-1 text-[10px] capitalize">Administrator</Badge>
        </div>
      </div>

      {/* Two-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Account */}
        <form onSubmit={handleProfileSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>Your username and email address</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-username" className="text-xs">Username</Label>
                <Input
                  id="profile-username"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setProfileMsg(null); }}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-email" className="text-xs">Email</Label>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setProfileMsg(null); }}
                  required
                />
              </div>
              {profileMsg && (
                <p className={cn('text-xs', profileMsg.ok ? 'text-emerald-400' : 'text-red-400')}>
                  {profileMsg.text}
                </p>
              )}
            </CardContent>
            <CardFooter>
              <Button type="submit" size="sm" disabled={!profileDirty || updateProfile.isPending}>
                {updateProfile.isPending ? 'Saving…' : 'Save changes'}
              </Button>
            </CardFooter>
          </Card>
        </form>

        {/* Right: Security */}
        <form onSubmit={handlePasswordSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Change your login password</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password" className="text-xs">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => { setNewPassword(e.target.value); setPasswordMsg(null); }}
                  placeholder="Min. 6 characters"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password" className="text-xs">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setPasswordMsg(null); }}
                  placeholder="Repeat password"
                />
                {newPassword && confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-xs text-red-400 mt-1">Passwords do not match.</p>
                )}
              </div>
              {passwordMsg && (
                <p className={cn('text-xs', passwordMsg.ok ? 'text-emerald-400' : 'text-red-400')}>
                  {passwordMsg.text}
                </p>
              )}
            </CardContent>
            <CardFooter>
              <Button
                type="submit"
                size="sm"
                disabled={newPassword.length < 6 || newPassword !== confirmPassword || changePassword.isPending}
              >
                {changePassword.isPending ? 'Updating…' : 'Update password'}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </div>
  );
}
