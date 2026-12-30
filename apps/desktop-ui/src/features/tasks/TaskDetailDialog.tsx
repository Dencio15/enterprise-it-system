import { Button } from '@/components/ui/button';
import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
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

  const isPendingOrRunning = canEdit && (task.status === 'Pending' || task.status === 'Running');

  // Parse reason from payload for assign tasks
  let reason: string | null = null;
  if (task.payload) {
    try {
      const p = JSON.parse(task.payload);
      reason = p.reason ?? null;
    } catch { /* ignore */ }
  }

  async function handleUpdate(status: 'completed' | 'failed' | 'cancelled') {
    try {
      await update.mutateAsync({ id: task.id, status, output: notes.trim() || undefined });
      onClose();
    } catch { /* the hook shows the reason */ }
  }

  const statusCls = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
    Cancelled: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    Running:   'bg-blue-900/40 text-blue-400 border-blue-700/40',
    Pending:   'bg-amber-900/40 text-amber-400 border-amber-700/40',
  }[task.status] ?? 'bg-slate-700/40 text-slate-400 border-slate-600/40';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="capitalize">{task.action} Task</DialogTitle>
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
            <span className={`text-xs px-2 py-0.5 rounded border ${statusCls}`}>{task.status}</span>
          </div>

          {/* Reason (for assign tasks) */}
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
                placeholder="e.g. Physically placed in server rack B2"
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
