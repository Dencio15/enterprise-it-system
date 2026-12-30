import { LoadingState, ErrorState } from '@/components/PageState';
import { useState, useEffect } from 'react';
import { Settings, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useUserSettings, useUpsertUserSettings } from '@/features/forms/useUserSettings';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export function UserSettingsPage() {
  const { data: settings, isLoading, isLoadingError: isError, error, refetch } = useUserSettings();
  const upsert = useUpsertUserSettings();

  const [gmailSender, setGmailSender] = useState('');
  const [gmailAppPass, setGmailAppPass] = useState('');
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    if (settings) {
      setGmailSender(settings.gmailSender ?? '');
      setGmailAppPass('');
    }
  }, [settings]);

  async function handleSave() {
    try {
      await upsert.mutateAsync({
        gmailSender: gmailSender.trim() || null,
        gmailAppPass: gmailAppPass || null,
      });
      toast.success('Settings saved');
      setGmailAppPass('');
    } catch {
      toast.error('Failed to save settings.');
    }
  }

  return (
    <div className="max-w-lg">
      <div className="flex items-center gap-3 mb-6">
        <Settings size={20} className="text-muted-foreground" />
        <div>
          <h1 className="text-lg font-semibold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Configure your Gmail credentials for form notifications</p>
        </div>
      </div>

      {isLoading ? (
        <LoadingState what="settings" />
      ) : isError ? <ErrorState what="settings" error={error} onRetry={refetch} /> : (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <div>
              <h2 className="text-sm font-medium text-foreground mb-3">Gmail Notification Credentials</h2>
              <p className="text-xs text-muted-foreground mb-4">
                These credentials are used to send approval request emails and employee notifications.
                Use a{' '}
                <span className="text-blue-400">Gmail App Password</span>
                {' '}— not your regular Gmail password.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="user-settings-gmail-address" className="text-xs text-muted-foreground mb-1 block">Gmail Address</Label>
                <Input id="user-settings-gmail-address"
                  type="email"
                  value={gmailSender}
                  onChange={(e) => setGmailSender(e.target.value)}
                  placeholder="yourname@gmail.com"
                />
              </div>

              <div>
                <Label htmlFor="user-settings-app-password" className="text-xs text-muted-foreground mb-1 block">
                  App Password {settings?.hasAppPass && <span className="text-emerald-400 ml-1">✓ configured</span>}
                </Label>
                <div className="relative">
                  <Input id="user-settings-app-password"
                    type={showPass ? 'text' : 'password'}
                    value={gmailAppPass}
                    onChange={(e) => setGmailAppPass(e.target.value)}
                    placeholder={settings?.hasAppPass ? '••••••••••••••••' : 'xxxx xxxx xxxx xxxx'}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPass ? 'Hide app password' : 'Show app password'}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Generate one at myaccount.google.com/apppasswords (requires 2-Step Verification)
                </p>
              </div>
            </div>
          </CardContent>

          <CardFooter className="border-0 bg-transparent pt-2 pb-5 px-5">
            <Button
              size="sm"
              onClick={handleSave}
              disabled={upsert.isPending}
              className="bg-blue-600 hover:bg-blue-500 text-white"
            >
              {upsert.isPending ? 'Saving…' : 'Save Settings'}
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
