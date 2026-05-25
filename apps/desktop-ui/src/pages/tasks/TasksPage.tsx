import { useState } from 'react';
import { CheckCircle, XCircle, Clock, RefreshCw, ClipboardList } from 'lucide-react';
import { useTasks } from '@/features/tasks/useTasks';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import type { TaskDto } from '@enterprise-it/shared';

export function TasksPage() {
  const { data: tasks = [], isLoading, isError, refetch, isFetching } = useTasks(10);
  const [selected, setSelected] = useState<TaskDto | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Tasks</h1>
          <p className="text-sm text-slate-500 mt-0.5">{tasks.length} recent tasks</p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-surface-raised border border-slate-700/50 hover:border-slate-600 rounded-lg transition-colors disabled:opacity-50"
        >
          <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <RefreshCw size={18} className="animate-spin mr-2" />
          Loading tasks…
        </div>
      )}

      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500">
          <p className="text-sm">Failed to load tasks.</p>
          <button onClick={() => refetch()} className="text-xs text-blue-400 hover:text-blue-300 underline">
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500">
          <ClipboardList size={32} className="text-slate-700" />
          <p className="text-sm">No tasks yet.</p>
        </div>
      )}

      {tasks.length > 0 && (
        <div className="bg-surface-raised border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Action</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Machine</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Created</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {tasks.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => setSelected(t)}
                  className="hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StatusIcon status={t.status} />
                      <StatusBadge status={t.status} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300 capitalize font-medium">{t.action}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono text-xs">
                    {t.machineHostname ?? t.machineId.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(t.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                    {t.output ?? <span className="text-slate-700 italic">Click to view</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <TaskDetailDialog
          task={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'Completed') return <CheckCircle size={14} className="text-emerald-400 shrink-0" />;
  if (status === 'Failed')    return <XCircle     size={14} className="text-red-400 shrink-0" />;
  return <Clock size={14} className="text-amber-400 shrink-0" />;
}

function StatusBadge({ status }: { status: string }) {
  const cls = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
    Running:   'bg-blue-900/40 text-blue-400 border-blue-700/40',
    Pending:   'bg-amber-900/40 text-amber-400 border-amber-700/40',
  }[status] ?? 'bg-slate-700/40 text-slate-400 border-slate-600/40';
  return <span className={`text-xs px-1.5 py-0.5 rounded border ${cls}`}>{status}</span>;
}
