import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateTaskStatus } from './useTasks';
import type { TaskDto } from '@enterprise-it/shared';

interface Props {
  task: TaskDto;
  onClose: () => void;
}

export function TaskDetailDialog({ task, onClose }: Props) {
  const [notes, setNotes] = useState('');
  const update = useUpdateTaskStatus();

  const isPendingOrRunning = task.status === 'Pending' || task.status === 'Running';

  let reason: string | null = null;
  if (task.action === 'assign' && task.payload) {
    try {
      const p = JSON.parse(task.payload);
      reason = p.reason ?? null;
    } catch { /* ignore */ }
  }

  async function handleUpdate(status: 'completed' | 'failed') {
    await update.mutateAsync({ id: task.id, status, output: notes.trim() || undefined });
    onClose();
  }

  const statusVariant = ({
    Completed: 'success',
    Failed:    'danger',
    Running:   'secondary',
    Pending:   'warning',
  } as const)[task.status as 'Completed' | 'Failed' | 'Running' | 'Pending'] ?? 'secondary';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="capitalize">{task.action} Task</DialogTitle>
          <DialogDescription>
            {task.machineHostname ?? task.machineId.slice(0, 8)}
            {' · '}
            {new Date(task.createdAt).toLocaleString()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-[hsl(var(--muted-foreground))]">Status</span>
            <Badge variant={statusVariant}>{task.status}</Badge>
          </div>

          {/* Reason (for assign tasks) */}
          {reason && (
            <div className="space-y-1">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Reason</p>
              <p className="text-xs bg-[hsl(var(--muted))]/40 rounded-[var(--radius)] p-2.5">{reason}</p>
            </div>
          )}

          {/* Existing output / notes */}
          {task.output && (
            <div className="space-y-1">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Notes</p>
              <p className="text-xs bg-[hsl(var(--muted))]/40 rounded-[var(--radius)] p-2.5">{task.output}</p>
            </div>
          )}

          {/* Notes input (only when actionable) */}
          {isPendingOrRunning && (
            <div className="space-y-1.5">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Add notes (optional)</p>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="text-xs"
                placeholder="e.g. Physically placed in server rack B2"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          {isPendingOrRunning && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleUpdate('failed')}
                disabled={update.isPending}
                className="text-red-400 border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
              >
                Cancel Task
              </Button>
              <Button
                size="sm"
                onClick={() => handleUpdate('completed')}
                disabled={update.isPending}
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {update.isPending ? 'Saving…' : 'Mark Complete'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
