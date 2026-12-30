import { useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDiscardGuard } from '@/components/ConfirmDialog';

interface Props {
  title: string;
  children: ReactNode;
  action: string;
  placeholder: string;
  required?: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
}

/** Creates a move task: says what will happen, asks why, sends it. */
export function ReasonDialog({ title, children, action, placeholder, required, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { requestClose, discardDialog } = useDiscardGuard(() => !!reason.trim(), onCancel);

  async function submit() {
    if (busy || (required && !reason.trim())) return;
    setBusy(true);
    setError('');
    try { await onConfirm(reason.trim()); }
    catch (e) {
      setError(e instanceof Error ? e.message : 'The task could not be created.');
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
      <DialogContent className="max-w-sm">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="[&_b]:font-medium [&_b]:text-slate-200">{children}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="move-reason" className="text-xs">Reason{!required && ' (optional)'}</Label>
            <Textarea id="move-reason" autoFocus rows={3} required={required} value={reason} onChange={(e) => setReason(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(); } }}
              placeholder={placeholder} className="text-sm resize-none" />
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={requestClose}>Cancel</Button>
            <Button type="submit" size="sm" disabled={busy || (required && !reason.trim())} className="text-white bg-blue-600 hover:bg-blue-500">{busy ? 'Creating…' : action}</Button>
          </DialogFooter>
        </form>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
