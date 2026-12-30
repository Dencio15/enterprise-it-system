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
  const [currentPassword, setCurrentPassword] = useState('');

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
    changePassword.mutate({ id: userId, newPassword, currentPassword }, {
      onSuccess: () => { setNewPassword(''); setCurrentPassword(''); },
    });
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
              <Label htmlFor="profile-current-password">Current password</Label>
              <Input id="profile-current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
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
