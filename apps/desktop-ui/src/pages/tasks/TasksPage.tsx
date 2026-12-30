import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { useState } from 'react';
import { CheckCircle, XCircle, Clock, RefreshCw, ClipboardList, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTasks } from '@/features/tasks/useTasks';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import type { TaskDto, TaskStatus } from '@enterprise-it/shared';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

export function TasksPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [search, setSearch] = useState('');
  const filtered = !!status || !!search.trim();
  const { data, isLoading, isLoadingError: isError, error, refetch, isFetching } = useTasks(page, PAGE_SIZE, status, search.trim());
  const [selected, setSelected] = useState<TaskDto | null>(null);

  const tasks = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{isLoading || isError ? '\u00A0' : <>{total} task{total !== 1 ? 's' : ''} total</>}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search PC, action or user…" aria-label="Search tasks" className="max-w-xs text-xs" />
        <div role="group" aria-label="Filter by status" className="flex gap-1">
          {(['', 'Pending', 'Completed', 'Failed', 'Cancelled'] as const).map((s) => (
            <Button key={s} size="sm" variant={s === status ? 'secondary' : 'ghost'} aria-pressed={s === status} onClick={() => { setStatus(s); setPage(1); }}>{s || 'All'}</Button>
          ))}
        </div>
      </div>

      {isLoading && <LoadingState what="tasks" />}
      {isError && tasks.length === 0 && <ErrorState what="tasks" error={error} onRetry={refetch} />}
      {!isLoading && !isError && tasks.length === 0 && <EmptyState icon={ClipboardList}>{filtered ? 'No tasks match.' : 'No tasks yet.'}</EmptyState>}

      {tasks.length > 0 && (
        <>
          <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Action</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Machine</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Asked by</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Created</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((t) => (
                  <TableRow key={t.id} onClick={() => setSelected(t)} tabIndex={0} aria-label={`Open ${t.action} task`}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSelected(t); }} className="cursor-pointer outline-none focus-visible:bg-muted">
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusIcon status={t.status} />
                        <StatusBadge status={t.status} />
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-foreground capitalize font-medium">{t.action}</TableCell>
                    <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">
                      {t.machineHostname ?? t.machineId.slice(0, 8)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">{t.createdByName ?? '—'}</TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(t.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground max-w-xs truncate">
                      {t.output ?? <span className="text-muted-foreground/40 italic">Click to view</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages} &middot; {total} total
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Previous page"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || isFetching}
              >
                <ChevronLeft size={14} />
              </Button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && (p as number) - (arr[idx - 1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === '...' ? (
                    <span key={`ellipsis-${i}`} className="px-1 text-xs text-muted-foreground">…</span>
                  ) : (
                    <Button
                      key={p}
                      variant="ghost"
                      size="icon"
                      className={cn('h-7 w-7', p === page && 'bg-blue-600 text-white hover:bg-blue-500')}
                      aria-label={`Page ${p}`}
                      aria-current={p === page ? 'page' : undefined}
                      onClick={() => setPage(p as number)}
                      disabled={isFetching}
                    >
                      {p}
                    </Button>
                  ),
                )}

              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Next page"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isFetching}
              >
                <ChevronRight size={14} />
              </Button>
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
  if (status === 'Cancelled') return <XCircle     size={14} className="text-muted-foreground shrink-0" />;
  return <Clock size={14} className="text-amber-400 shrink-0" />;
}

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
    Running:   'bg-blue-900/40 text-blue-400 border-blue-700/40',
    Pending:   'bg-amber-900/40 text-amber-400 border-amber-700/40',
  };
  return (
    <Badge className={cn('rounded border text-xs px-1.5 py-0.5 h-auto', cls[status] ?? 'bg-muted text-muted-foreground border-border')}>
      {status}
    </Badge>
  );
}
