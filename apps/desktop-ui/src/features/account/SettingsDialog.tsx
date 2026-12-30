import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useDiscardGuard } from '@/components/ConfirmDialog';
import { ErrorState, LoadingState } from '@/components/PageState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUserSettings, useUpsertUserSettings } from '@/features/forms/useUserSettings';
import { PasswordInput } from './PasswordInput';

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { data: settings, isLoading, isLoadingError, error, refetch } = useUserSettings();
  const upsert = useUpsertUserSettings();

  const [gmailSender, setGmailSender] = useState('');
  const [gmailAppPass, setGmailAppPass] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => { if (settings) setGmailSender(settings.gmailSender ?? ''); }, [settings]);

  const changed = !!settings && (gmailSender !== (settings.gmailSender ?? '') || !!gmailAppPass);
  const ready = !!settings?.gmailSender && settings.hasAppPass;
  const { requestClose, discardDialog } = useDiscardGuard(() => changed, onClose);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaveError('');
    try {
      await upsert.mutateAsync({ gmailSender: gmailSender.trim() || null, gmailAppPass: gmailAppPass || null });
      toast.success('Settings saved');
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'The settings could not be saved.');
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !upsert.isPending) requestClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Only for your own account</DialogDescription>
        </DialogHeader>
        {isLoading ? <LoadingState what="settings" /> : isLoadingError ? <ErrorState what="settings" error={error} onRetry={refetch} /> : (
          <form onSubmit={save} className="space-y-5">
            <section className="p-4 space-y-4 border rounded-xl border-border bg-background/40">
              <div className="flex items-start gap-3">
                <Mail size={18} className="mt-0.5 text-blue-400 shrink-0" />
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-foreground">Email for forms</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">Sends approval requests, and tells employees the result.</p>
                </div>
                <span className={`flex items-center gap-1 px-2 py-0.5 text-xs border rounded-full shrink-0 ${ready ? 'text-emerald-400 border-emerald-700/40 bg-emerald-900/20' : 'text-amber-400 border-amber-700/40 bg-amber-900/20'}`}>
                  {ready ? <><CheckCircle2 size={12} /> Set up</> : <><TriangleAlert size={12} /> Not set up</>}
                </span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-settings-gmail-address">Gmail address</Label>
                <Input id="user-settings-gmail-address" autoFocus type="email" value={gmailSender} onChange={(e) => setGmailSender(e.target.value)} placeholder="yourname@gmail.com" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-settings-app-password">Gmail app password</Label>
                <PasswordInput id="user-settings-app-password" autoComplete="off" value={gmailAppPass} onChange={setGmailAppPass} placeholder={settings?.hasAppPass ? 'Saved. Leave empty to keep it' : 'xxxx xxxx xxxx xxxx'} />
              </div>
              <ol className="pl-4 space-y-1 text-xs list-decimal text-muted-foreground">
                <li>Turn on 2-Step Verification in your Google account.</li>
                <li>Open <span className="text-foreground">myaccount.google.com/apppasswords</span> and make one.</li>
                <li>Paste it here. Do not use your normal Gmail password.</li>
              </ol>
            </section>
            {saveError && <p role="alert" className="text-sm text-red-400">{saveError}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={upsert.isPending} onClick={requestClose}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending || !changed}>{upsert.isPending ? 'Saving…' : 'Save changes'}</Button>
            </DialogFooter>
          </form>
        )}
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
