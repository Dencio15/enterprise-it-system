import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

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
          <Label className="text-xs">Reason (optional)</Label>
          <Textarea
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.metaKey) onConfirm(reason); }}
            rows={2}
            placeholder="e.g. maintenance required"
            className="text-xs resize-none"
          />
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <Button variant="destructive" size="sm" onClick={() => onConfirm(reason)}>Remove from slot</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
