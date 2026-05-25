import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';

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
              {displacedHostname ? 'Swap Machines' : sourceRoomName ? 'Move Machine' : 'Assign Machine to Slot'}
            </DialogTitle>
            <DialogDescription>
              {sourceRoomName ? (
                <>Moving <span className="text-slate-200 font-medium">{hostname}</span> from{' '}
                <span className="text-slate-200 font-medium">{sourceRoomName}</span> to{' '}
                <span className="text-slate-200 font-medium">{roomName}</span></>
              ) : (
                <>Placing <span className="text-slate-200 font-medium">{hostname}</span> in{' '}
                <span className="text-slate-200 font-medium">{roomName}</span></>
              )}
              {displacedHostname && (
                <><br /><span className="text-amber-400 font-medium">{displacedHostname}</span>{' '}
                will be returned to Unassigned Machines.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-xs text-slate-400">Reason for assignment</label>
            <textarea
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="input-base resize-none"
              placeholder="e.g. New workstation setup for Finance team"
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>
          <DialogFooter>
            <button onClick={onCancel} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
              Cancel
            </button>
            <button
              onClick={() => { if (reason.trim()) setStep('confirm'); }}
              disabled={!reason.trim()}
              className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-40"
            >
              Continue
            </button>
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
