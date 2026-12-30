import { Button } from '@/components/ui/button';
import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { isOpen, taskPayload, TaskStatusBadge } from './taskInfo';
import { useUpdateTaskStatus } from './useTasks';
import { usePermissions } from '@/lib/permissions';
import type { TaskDto } from '@enterprise-it/shared';

interface Props {
  task: TaskDto;
  onClose: () => void;
}

export function TaskDetailDialog({ task, onClose }: Props) {
  const [notes, setNotes] = useState('');
  const update = useUpdateTaskStatus();
  const { canEdit } = usePermissions();

  const isPendingOrRunning = canEdit && isOpen(task);

  const { reason, itemName } = taskPayload(task);

  async function handleUpdate(status: 'completed' | 'failed' | 'cancelled') {
    try {
      await update.mutateAsync({ id: task.id, status, output: notes.trim() || undefined });
      onClose();
    } catch { /* the hook shows the reason */ }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="first-letter:uppercase">{task.action} task</DialogTitle>
          <DialogDescription>
            {task.machineHostname ?? task.machineId.slice(0, 8)}
            {' · '}
            {new Date(task.createdAt).toLocaleString()}
            {task.createdByName && ` · asked by ${task.createdByName}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Status</span>
            <TaskStatusBadge status={task.status} />
          </div>

          {itemName && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">Item</span>
              <span className="text-sm text-slate-200">{itemName}</span>
            </div>
          )}

          {/* Reason (for moves of PCs and items) */}
          {reason && (
            <div className="space-y-1">
              <p className="text-xs text-slate-400">Reason</p>
              <p className="text-xs text-slate-300 bg-slate-800/60 rounded-lg p-2.5">{reason}</p>
            </div>
          )}

          {/* Existing output / notes */}
          {task.output && (
            <div className="space-y-1">
              <p className="text-xs text-slate-400">Notes</p>
              <p className="text-xs text-slate-300 bg-slate-800/60 rounded-lg p-2.5">{task.output}</p>
            </div>
          )}

          {/* Notes input (only when actionable) */}
          {isPendingOrRunning && (
            <div className="space-y-1.5">
              <label htmlFor="task-detail-dialog-add-notes-optional" className="text-xs text-slate-400">Add notes (optional)</label>
              <textarea id="task-detail-dialog-add-notes-optional"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="input-base resize-none text-xs w-full"
                placeholder="e.g. Done, cable replaced too"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          {isPendingOrRunning && (
            <>
              <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => handleUpdate('cancelled')}>Cancel task</Button>
              <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => handleUpdate('failed')} className="text-red-400">Mark failed</Button>
              <Button size="sm" disabled={update.isPending} onClick={() => handleUpdate('completed')} className="text-white bg-emerald-700 hover:bg-emerald-600">{update.isPending ? 'Saving…' : 'Mark complete'}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
