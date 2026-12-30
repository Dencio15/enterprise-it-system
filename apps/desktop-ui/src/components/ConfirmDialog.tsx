import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** The verb on the button, the same as in the title. */
  action: string;
  safe?: boolean;
  cancel?: string;
  /** Throw to keep the dialog open with the reason in it. */
  onConfirm: () => unknown;
}

/** Every "are you sure" in the app. Closes when the work is done, stays open and says why when it failed. */
export function ConfirmDialog({ open, onClose, title, children, action, safe, cancel = 'Cancel', onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) setError(''); }, [open]);

  // The caller often clears its target on close; keep the words until the dialog has faded out
  const shown = useRef({ title, children, action });
  if (open) shown.current = { title, children, action };

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{shown.current.title}</AlertDialogTitle>
          <AlertDialogDescription asChild><div>{shown.current.children}</div></AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{cancel}</AlertDialogCancel>
          <Button onClick={confirm} disabled={busy} className={`h-9 text-white ${safe ? 'bg-blue-600 hover:bg-blue-500' : 'bg-red-600 hover:bg-red-500'}`}>
            {busy ? 'Working…' : shown.current.action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * For dialogs people type in. Escape, a click outside, X and Cancel all go through `requestClose`,
 * which asks first when something would be lost.
 */
export function useDiscardGuard(isDirty: () => boolean, close: () => void) {
  const [asking, setAsking] = useState(false);
  return {
    requestClose: () => { if (isDirty()) setAsking(true); else close(); },
    discardDialog: (
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} title="Discard your changes?" action="Discard" cancel="Keep editing" onConfirm={close}>
        What you typed here has not been saved.
      </ConfirmDialog>
    ),
  };
}
