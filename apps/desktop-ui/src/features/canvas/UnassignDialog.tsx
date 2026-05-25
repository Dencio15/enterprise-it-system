import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

interface Props {
  hostname: string;
  roomName: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

export function UnassignDialog({ hostname, roomName, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState('');

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Remove Machine from Slot</DialogTitle>
          <DialogDescription>
            <span className="text-slate-200 font-medium">{hostname}</span> will be removed from{' '}
            <span className="text-slate-200 font-medium">{roomName}</span> and returned to the unassigned pool.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <label className="text-xs text-slate-400">Reason (optional)</label>
          <textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.metaKey) onConfirm(reason); }}
            rows={2}
            placeholder="e.g. maintenance required"
            className="input-base w-full resize-none text-xs"
          />
        </div>

        <DialogFooter>
          <button onClick={onCancel} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason)}
            className="px-4 py-2 text-xs text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors"
          >
            Remove
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
