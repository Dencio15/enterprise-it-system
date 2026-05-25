import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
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

  // Parse reason from payload for assign tasks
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

  const statusCls = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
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
              <label className="text-xs text-slate-400">Add notes (optional)</label>
              <textarea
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
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
          >
            Close
          </button>

          {isPendingOrRunning && (
            <>
              <button
                onClick={() => handleUpdate('failed')}
                disabled={update.isPending}
                className="px-4 py-2 text-xs text-red-400 border border-red-700/50 hover:bg-red-900/30 rounded-lg transition-colors disabled:opacity-40"
              >
                Cancel Task
              </button>
              <button
                onClick={() => handleUpdate('completed')}
                disabled={update.isPending}
                className="px-4 py-2 text-xs text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors disabled:opacity-40"
              >
                {update.isPending ? 'Saving…' : 'Mark Complete'}
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
