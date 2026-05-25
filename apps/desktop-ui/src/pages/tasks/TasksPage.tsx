import { useState } from 'react';
import { CheckCircle, XCircle, Clock, RefreshCw, ClipboardList, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTasks } from '@/features/tasks/useTasks';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import type { TaskDto } from '@enterprise-it/shared';

const PAGE_SIZE = 10;

export function TasksPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch, isFetching } = useTasks(page, PAGE_SIZE);
  const [selected, setSelected] = useState<TaskDto | null>(null);

  const tasks = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Tasks</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} task{total !== 1 ? 's' : ''} total</p>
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
        <>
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

          {/* Pagination */}
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-slate-500">
              Page {page} of {totalPages} &middot; {total} total
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || isFetching}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && (p as number) - (arr[idx - 1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === '...' ? (
                    <span key={`ellipsis-${i}`} className="px-1 text-xs text-slate-600">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      disabled={isFetching}
                      className={`min-w-[28px] h-7 px-2 rounded-lg text-xs transition-colors disabled:opacity-60 ${
                        p === page
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/40'
                      }`}
                    >
                      {p}
                    </button>
                  ),
                )}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isFetching}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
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
