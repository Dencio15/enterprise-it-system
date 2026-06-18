import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ArrowRight } from 'lucide-react';

interface Props {
  hostname: string;
  roomName: string;
  sourceRoomName?: string;
  displacedHostname?: string;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
}

export function AssignDialog({ hostname, roomName, sourceRoomName, displacedHostname, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState('');
  const [step, setStep] = useState<'reason' | 'confirm'>('reason');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm(reason);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create assignment task.';
      // Try to extract JSON error body from API
      let displayMsg = msg;
      try {
        const parsed = JSON.parse(msg);
        displayMsg = parsed.error ?? msg;
      } catch { /* raw text */ }
      setError(displayMsg);
      setBusy(false);
      setStep('reason');
    }
  }

  return (
    <>
      {/* Step 1: Reason dialog */}
      <Dialog open={step === 'reason'} onOpenChange={(open) => { if (!open) onCancel(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {displacedHostname ? 'Swap Machines' : sourceRoomName ? 'Move Machine' : 'Assign Machine'}
            </DialogTitle>
            <DialogDescription className="sr-only">Assign a machine to a floor plan slot</DialogDescription>
          </DialogHeader>

          {/* Assignment summary block */}
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs space-y-1.5">
            <div className="flex items-center gap-2 text-foreground">
              <span className="font-mono font-medium">{hostname}</span>
              <ArrowRight size={11} className="text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">{roomName}</span>
            </div>
            {sourceRoomName && (
              <p className="text-muted-foreground">
                Moving from <span className="font-medium text-foreground">{sourceRoomName}</span>
              </p>
            )}
            {displacedHostname && (
              <p className="text-amber-400 text-[11px]">
                ⚠ <span className="font-medium">{displacedHostname}</span> will be returned to the unassigned pool
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Reason for assignment</Label>
            <Textarea
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              className="text-xs resize-none"
              placeholder="e.g. New workstation setup for Finance team"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
            <Button size="sm" onClick={() => { if (reason.trim()) setStep('confirm'); }} disabled={!reason.trim()}>
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Step 2: Confirm alert */}
      <AlertDialog open={step === 'confirm'}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {displacedHostname ? 'Confirm Swap' : 'Confirm Assignment'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will create a work-order task to physically{' '}
              {sourceRoomName ? (
                <>move <span className="text-slate-200 font-medium">{hostname}</span> from{' '}
                <span className="text-slate-200 font-medium">{sourceRoomName}</span> to{' '}
                <span className="text-slate-200 font-medium">{roomName}</span></>
              ) : (
                <>place <span className="text-slate-200 font-medium">{hostname}</span> in{' '}
                <span className="text-slate-200 font-medium">{roomName}</span></>
              )}.
              {displacedHostname && (
                <>{' '}<span className="text-amber-400 font-medium">{displacedHostname}</span>{' '}
                will be displaced to Unassigned Machines.</>
              )}
              {' '}The destination slot will show as <span className="text-amber-400">Pending</span> until the task is marked complete.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setStep('reason')}>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} disabled={busy} className={busy ? 'opacity-50' : ''}>
              {busy ? 'Creating…' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
