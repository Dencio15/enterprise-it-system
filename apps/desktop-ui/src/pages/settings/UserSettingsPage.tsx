import { useState, useEffect } from 'react';
import { Settings, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useUserSettings, useUpsertUserSettings } from '@/features/forms/useUserSettings';

export function UserSettingsPage() {
  const { data: settings, isLoading } = useUserSettings();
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
        <Settings size={20} className="text-slate-400" />
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Settings</h1>
          <p className="text-sm text-slate-500 mt-0.5">Configure your Gmail credentials for form notifications</p>
        </div>
      </div>

      {isLoading ? (
        <div className="text-slate-500 text-sm">Loading…</div>
      ) : (
        <div className="bg-surface-raised border border-slate-700/50 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-medium text-slate-300 mb-3">Gmail Notification Credentials</h2>
            <p className="text-xs text-slate-500 mb-4">
              These credentials are used to send approval request emails and employee notifications.
              Use a{' '}
              <span className="text-blue-400">Gmail App Password</span>
              {' '}— not your regular Gmail password.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Gmail Address</label>
              <input
                type="email"
                value={gmailSender}
                onChange={(e) => setGmailSender(e.target.value)}
                placeholder="yourname@gmail.com"
                className="input-base w-full"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                App Password {settings?.hasAppPass && <span className="text-emerald-400 ml-1">✓ configured</span>}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={gmailAppPass}
                  onChange={(e) => setGmailAppPass(e.target.value)}
                  placeholder={settings?.hasAppPass ? '••••••••••••••••' : 'xxxx xxxx xxxx xxxx'}
                  className="input-base w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Generate one at myaccount.google.com/apppasswords (requires 2-Step Verification)
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleSave}
              disabled={upsert.isPending}
              className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-50"
            >
              {upsert.isPending ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
