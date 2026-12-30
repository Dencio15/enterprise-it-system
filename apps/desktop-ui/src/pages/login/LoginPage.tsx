import { FormEvent, useState } from 'react';
import { API_BASE, IS_INSTALLED_APP, setServerAddress } from '@/lib/api-client';
import { useLogin } from '@/features/auth/useLogin';
import { Monitor } from 'lucide-react';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [server, setServer] = useState<string | null>(null);
  const { submit, isLoading, error } = useLogin();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit(username, password);
  }

  return (
    <div className="min-h-full flex items-center justify-center bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8 gap-3">
          <div className="p-3 rounded-2xl bg-blue-600/20 border border-blue-600/30">
            <Monitor size={28} className="text-blue-400" />
          </div>
          <h1 className="text-xl font-semibold text-foreground">Enterprise IT</h1>
          <p className="text-sm text-muted-foreground">Sign in to your account</p>
        </div>

        <Card className="rounded-2xl">
          <form onSubmit={handleSubmit}>
            <CardContent className="pt-6 space-y-4">
              {error && (
                <div className="text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="login-username" className="text-xs font-medium text-muted-foreground">
                  Username
                </Label>
                <Input id="login-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="login-password" className="text-xs font-medium text-muted-foreground">
                  Password
                </Label>
                <Input id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </CardContent>

            <CardFooter className="border-0 bg-transparent pt-2 pb-6 px-4">
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white"
              >
                {isLoading ? 'Signing in…' : 'Sign in'}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {IS_INSTALLED_APP && (server === null ? (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Server: {API_BASE}{' '}
            <button className="text-blue-400 underline hover:text-blue-300" onClick={() => setServer(API_BASE)}>Change</button>
          </p>
        ) : (
          <form className="mt-4 space-y-1" onSubmit={(e) => { e.preventDefault(); setServerAddress(server); }}>
            <Label htmlFor="login-server" className="text-xs">Server address</Label>
            <div className="flex gap-2">
              <Input id="login-server" type="url" required value={server} onChange={(e) => setServer(e.target.value)} placeholder="http://192.168.1.10:5064" />
              <Button type="submit" variant="outline">Save</Button>
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
