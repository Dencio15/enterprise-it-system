import { PageHeader, SearchBox, TableCard, TH } from '@/components/ListPage';
import { Pagination, PAGE_SIZE } from '@/components/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { useState } from 'react';
import { RefreshCw, ClipboardList } from 'lucide-react';
import { useTasks } from '@/features/tasks/useTasks';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import type { TaskDto, TaskStatus } from '@enterprise-it/shared';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { taskPayload, TaskStatusBadge } from '@/features/tasks/taskInfo';

export function TasksPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [search, setSearch] = useState('');
  const filtered = !!status || !!search.trim();
  const { data, isLoading, isLoadingError: isError, error, refetch, isFetching } = useTasks(page, PAGE_SIZE, status, search.trim());
  const [selected, setSelected] = useState<TaskDto | null>(null);

  const tasks = data?.items ?? [];
  const total = data?.total ?? 0;

  return (
    <div>
      <PageHeader title="Tasks" description="Work for the IT team and commands sent to PCs">
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search PC, action or user…" label="Search tasks" />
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
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className={`${TH} w-[14%]`}>Action</TableHead>
                  <TableHead className={`${TH} w-[16%]`}>PC</TableHead>
                  <TableHead className={`${TH} w-[14%]`}>Asked by</TableHead>
                  <TableHead className={`${TH} w-[24%]`}>Notes</TableHead>
                  <TableHead className={`${TH} w-[18%]`}>Created</TableHead>
                  <TableHead className={`${TH} w-[14%]`}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((t) => (
                  <TableRow key={t.id} onClick={() => setSelected(t)} tabIndex={0} aria-label={`Open ${t.action} task`}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSelected(t); }} className="cursor-pointer outline-none focus-visible:bg-muted">
                    <TableCell className="px-4 py-3 text-foreground font-medium capitalize">{t.action}</TableCell>
                    <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">{t.machineHostname ?? t.machineId.slice(0, 8)}</TableCell>
                    <TableCell className="px-4 py-3 text-muted-foreground">{t.createdByName ?? '—'}</TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground max-w-[12rem] truncate">{t.output ?? taskPayload(t).itemName ?? taskPayload(t).reason ?? '—'}</TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleString()}</TableCell>
                    <TableCell className="px-4 py-3"><TaskStatusBadge status={t.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          <Pagination page={page} total={total} onPage={setPage} busy={isFetching} />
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
