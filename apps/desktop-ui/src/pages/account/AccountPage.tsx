import { UserCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export function AccountPage() {
  const username = useAuthStore((s) => s.username);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold">Account</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">
          Manage your account settings.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center py-20 gap-3 text-[hsl(var(--muted-foreground))]">
        <UserCircle size={48} className="opacity-20" />
        <p className="text-sm font-medium">{username}</p>
        <p className="text-xs opacity-50">Account settings coming soon.</p>
      </div>
    </div>
  );
}
