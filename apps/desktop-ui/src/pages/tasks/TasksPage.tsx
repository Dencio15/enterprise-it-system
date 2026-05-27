import { useState } from 'react';
import { CheckCircle, XCircle, Clock, RefreshCw, ClipboardList } from 'lucide-react';
import { useTasks } from '@/features/tasks/useTasks';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Pagination, PaginationContent, PaginationEllipsis,
  PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@/components/ui/pagination';
import type { TaskDto } from '@enterprise-it/shared';

const PAGE_SIZE = 10;

export function TasksPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch, isFetching } = useTasks(page, PAGE_SIZE);
  const [selected, setSelected] = useState<TaskDto | null>(null);

  const tasks      = data?.items ?? [];
  const total      = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce<(number | '...')[]>((acc, p, idx, arr) => {
      if (idx > 0 && (p as number) - (arr[idx - 1] as number) > 1) acc.push('...');
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Tasks</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">
            {total} task{total !== 1 ? 's' : ''} total
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-20 text-[hsl(var(--muted-foreground))]">
          <RefreshCw size={18} className="animate-spin mr-2" />
          Loading tasks…
        </div>
      )}

      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-[hsl(var(--muted-foreground))]">
          <p className="text-sm">Failed to load tasks.</p>
          <button onClick={() => refetch()} className="text-xs text-blue-400 hover:text-blue-300 underline">
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-[hsl(var(--muted-foreground))]">
          <ClipboardList size={32} className="opacity-20" />
          <p className="text-sm">No tasks yet.</p>
        </div>
      )}

      {tasks.length > 0 && (
        <>
          <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Action</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Machine</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Created</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]/50">
                {tasks.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelected(t)}
                    className="hover:bg-[hsl(var(--accent))]/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusIcon status={t.status} />
                        <StatusBadge status={t.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium capitalize">{t.action}</td>
                    <td className="px-4 py-3 text-[hsl(var(--muted-foreground))] font-mono text-xs">
                      {t.machineHostname ?? t.machineId.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[hsl(var(--muted-foreground))] whitespace-nowrap">
                      {new Date(t.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-[hsl(var(--muted-foreground))] max-w-xs truncate">
                      {t.output ?? <span className="opacity-40 italic">Click to view</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination — hidden when there's only one page */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-1">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                Page {page} of {totalPages} · {total} total
              </p>
              <Pagination className="w-auto mx-0">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1 || isFetching}
                    />
                  </PaginationItem>

                  {pageNumbers.map((p, i) =>
                    p === '...' ? (
                      <PaginationItem key={`e-${i}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={p}>
                        <PaginationLink
                          isActive={p === page}
                          onClick={() => setPage(p as number)}
                          disabled={isFetching}
                        >
                          {p}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}

                  <PaginationItem>
                    <PaginationNext
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages || isFetching}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      )}

      {selected && <TaskDetailDialog task={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'Completed') return <CheckCircle size={14} className="text-emerald-400 shrink-0" />;
  if (status === 'Failed')    return <XCircle     size={14} className="text-red-400 shrink-0" />;
  return <Clock size={14} className="text-amber-400 shrink-0" />;
}

function StatusBadge({ status }: { status: string }) {
  const variant = status === 'Completed' ? 'success'
    : status === 'Failed'    ? 'danger'
    : status === 'Running'   ? 'secondary'
    : 'warning';
  return <Badge variant={variant as 'success' | 'danger' | 'secondary' | 'warning'}>{status}</Badge>;
}
