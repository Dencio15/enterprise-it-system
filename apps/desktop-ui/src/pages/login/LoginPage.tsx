import { FormEvent, useState } from 'react';
import { useLogin } from '@/features/auth/useLogin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Monitor } from 'lucide-react';

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { submit, isLoading, error } = useLogin();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit(username, password);
  }

  return (
    <div className="min-h-full grid lg:grid-cols-2">
      {/* Left panel — branding */}
      <div className="hidden lg:flex flex-col justify-between bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--border))] p-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius)] bg-[hsl(var(--sidebar-accent))]">
            <Monitor size={16} className="text-[hsl(var(--sidebar-accent-foreground))]" />
          </div>
          <span className="text-sm font-semibold tracking-wide text-[hsl(var(--foreground))]">Enterprise IT</span>
        </div>

        <blockquote className="space-y-2">
          <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">
            "Centralised monitoring and management for every machine on your network."
          </p>
          <footer className="text-xs text-[hsl(var(--muted-foreground))]/60">IT Operations Platform</footer>
        </blockquote>
      </div>

      {/* Right panel — form */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-6">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius)] bg-[hsl(var(--accent))]">
              <Monitor size={16} />
            </div>
            <span className="text-sm font-semibold">Enterprise IT</span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Enter your credentials to access the dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-[var(--radius)] border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-400">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                required
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
