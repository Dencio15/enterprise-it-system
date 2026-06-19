import { useState, useMemo } from 'react';
import { RefreshCw, ClipboardList } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useTasks, useUpdateTaskStatus } from '@/features/tasks/useTasks';
import type { TaskDto } from '@enterprise-it/shared';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { PageHeader, StatusBadge, EmptyState, TableToolbar } from '@/components/shared';
import { cn } from '@/lib/utils';

export function TasksPage() {
  const { data, isLoading, isError, refetch, isFetching } = useTasks(1, 500);
  const [selected, setSelected] = useState<TaskDto | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'running' | 'completed' | 'failed'>('all');
  const [search, setSearch] = useState('');

  const tasks = data?.items ?? [];

  const counts = {
    all:       tasks.length,
    pending:   tasks.filter(t => t.status === 'Pending').length,
    running:   tasks.filter(t => t.status === 'Running').length,
    completed: tasks.filter(t => t.status === 'Completed').length,
    failed:    tasks.filter(t => t.status === 'Failed').length,
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    let list = tasks;
    if (activeTab !== 'all') {
      list = list.filter(t => t.status.toLowerCase() === activeTab);
    }
    if (q) {
      list = list.filter(t =>
        (t.machineHostname ?? '').toLowerCase().includes(q) ||
        t.action.toLowerCase().includes(q)
      );
    }
    // Float Failed and Running to top within each tab
    return [...list].sort((a, b) => {
      const priority = (s: string) => s === 'Failed' ? 0 : s === 'Running' ? 1 : 2;
      return priority(a.status) - priority(b.status);
    });
  }, [tasks, activeTab, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        subtitle={`${counts.all} task${counts.all !== 1 ? 's' : ''} total`}
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
        }
      />

      {isLoading && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </div>
      )}

      {isError && (
        <EmptyState
          icon={ClipboardList}
          heading="Failed to load tasks"
          body="There was a problem fetching task data."
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      )}

      {!isLoading && !isError && (
        <>
          <TableToolbar
            search={search}
            onSearch={setSearch}
            placeholder="Search by machine or action…"
          />

          <div className="flex gap-1 border-b border-border mb-4">
            {(['all', 'pending', 'running', 'completed', 'failed'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'px-3 py-2 text-xs font-medium capitalize border-b-2 -mb-px transition-colors',
                  activeTab === tab
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {tab} <span className="ml-1 text-[10px] opacity-60">({counts[tab]})</span>
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              heading="No tasks found"
              body={search ? 'Try a different search term.' : 'No tasks match the selected filter.'}
            />
          ) : (
            <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Action</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Machine</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Created</TableHead>
                    <TableHead className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((t) => (
                    <TableRow key={t.id} onClick={() => setSelected(t)} className="cursor-pointer">
                      <TableCell className="px-4 py-3">
                        <StatusBadge status={t.status} />
                      </TableCell>
                      <TableCell className="px-4 py-3 text-foreground capitalize font-medium">{t.action}</TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">
                        {t.machineHostname ?? t.machineId.slice(0, 8)}
                      </TableCell>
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
          )}
        </>
      )}

      {selected && (
        <TaskDetailSheet task={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

interface TaskDetailSheetProps {
  task: TaskDto;
  onClose: () => void;
}

function TaskDetailSheet({ task, onClose }: TaskDetailSheetProps) {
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

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="w-[400px] sm:w-[480px] flex flex-col">
        <SheetHeader>
          <SheetTitle className="capitalize">{task.action} Task</SheetTitle>
          <SheetDescription>
            {task.machineHostname ?? task.machineId.slice(0, 8)}
            {' · '}
            {new Date(task.createdAt).toLocaleString()}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-4">
          {/* Status */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Status</span>
            <StatusBadge status={task.status} />
          </div>

          {/* Reason (for assign tasks) */}
          {reason && (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Reason</p>
              <p className="text-xs text-foreground bg-muted/60 rounded-lg p-2.5">{reason}</p>
            </div>
          )}

          {/* Existing output / notes */}
          {task.output && (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Notes</p>
              <p className="text-xs text-foreground bg-muted/60 rounded-lg p-2.5">{task.output}</p>
            </div>
          )}

          {/* Notes input (only when actionable) */}
          {isPendingOrRunning && (
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Add notes (optional)</label>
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

        <SheetFooter className="flex-row gap-2 pt-4 border-t border-border">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>

          {isPendingOrRunning && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleUpdate('failed')}
                disabled={update.isPending}
                className="text-red-400 border-red-700/50 hover:bg-red-900/30 hover:text-red-300"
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
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
