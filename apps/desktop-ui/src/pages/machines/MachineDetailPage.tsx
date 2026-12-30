import { useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardList, Cpu, HardDrive, MapPin, MemoryStick, Monitor, Network, UserRound, type LucideIcon } from 'lucide-react';
import type { TaskDto } from '@enterprise-it/shared';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Dropdown } from '@/components/Dropdown';
import { EmptyState, ErrorState, LoadingState } from '@/components/PageState';
import { Button } from '@/components/ui/button';
import { useEmployees } from '@/features/employees/useEmployees';
import { AttachedItems } from '@/features/inventory/AttachedItems';
import { MachineActions } from '@/features/machines/MachineActions';
import { useAssignEmployee, useDeleteMachine, useResetMachineKey } from '@/features/machines/useMachineAdmin';
import { useMachines } from '@/features/machines/useMachines';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { taskPayload, TaskStatusBadge } from '@/features/tasks/taskInfo';
import { useMachineTasks } from '@/features/tasks/useTasks';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { useMachineStore } from '@/store/machineStore';

export function MachineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const openedDirectly = useLocation().key === 'default';
  const { data: machines = [], isLoading, isError, error, refetch } = useMachines();
  const { data: tasksData, isLoading: tasksLoading } = useMachineTasks(id, 1, 30);
  const tasks = tasksData?.items ?? [];
  const metrics = useMachineStore((s) => id ? s.liveMetrics[id] : undefined);
  const liveStatus = useMachineStore((s) => id ? s.liveStatus[id] : undefined);
  useMachineSubscription(id);

  const { isAdmin, canEdit } = usePermissions();
  const { data: employees = [] } = useEmployees();
  const assign = useAssignEmployee();
  const resetKey = useResetMachineKey();
  const remove = useDeleteMachine();
  const [ask, setAsk] = useState<'reset' | 'remove' | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskDto | null>(null);
  const [allTasks, setAllTasks] = useState(false);

  if (isLoading) return <LoadingState what="this PC" />;
  const machine = machines.find((m) => m.id === id);
  if (!machine && isError) return <ErrorState what="this PC" error={error} onRetry={refetch} />;
  if (!machine) {
    return (
      <EmptyState icon={Monitor} action={<Button size="sm" variant="outline" onClick={() => navigate('/machines')}>Back to Machines</Button>}>
        This PC does not exist. It may have been removed.
      </EmptyState>
    );
  }

  const status = liveStatus ?? machine.status;
  const online = status === 'Online';
  const live = online ? metrics : undefined;
  const statusCls = online ? 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30' : status === 'Pending' ? 'bg-amber-900/30 text-amber-400 border-amber-700/30' : 'bg-muted text-muted-foreground border-border';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" aria-label="Back" className="h-8 w-8" onClick={() => openedDirectly ? navigate('/machines') : navigate(-1)}><ArrowLeft size={16} /></Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold truncate text-foreground">{machine.hostname}</h1>
            <span className={`px-2 py-0.5 text-xs font-medium border rounded-full shrink-0 ${statusCls}`}>{status}</span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {online ? 'Online now' : machine.lastSeenAt ? `Last seen ${new Date(machine.lastSeenAt).toLocaleString()}` : 'Never connected'}
          </p>
        </div>
        {canEdit && <MachineActions machineId={machine.id} hostname={machine.hostname} online={online} />}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Meter icon={Cpu} label="CPU" pct={live?.cpuPct} />
        <Meter icon={MemoryStick} label="RAM" pct={live?.ramPct} note={machine.ramMb ? `of ${Math.round(machine.ramMb / 1024)} GB` : undefined} />
        <Meter icon={HardDrive} label="Disk size" text={live?.diskGb != null ? `${live.diskGb} GB` : undefined} />
        <Meter icon={Network} label="Network" text={live?.netDown != null ? (
          <span className="flex flex-wrap gap-x-3 text-base">
            <span className="flex items-center gap-1"><ArrowDown size={14} className="text-muted-foreground" aria-label="Download" />{speed(live.netDown)}</span>
            <span className="flex items-center gap-1"><ArrowUp size={14} className="text-muted-foreground" aria-label="Upload" />{speed(live.netUp ?? 0)}</span>
          </span>
        ) : undefined} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <AttachedItems machine={machine} machines={machines} tasks={tasks} canEdit={canEdit} onOpenTask={setSelectedTask} />

          <Panel title="Tasks" icon={ClipboardList}>
            {tasks.length === 0 ? <p className="py-2 text-sm text-muted-foreground">{tasksLoading ? 'Loading…' : 'Nothing was done on this PC yet.'}</p> : (
              <div className="-mx-2">
                {(allTasks ? tasks : tasks.slice(0, 5)).map((t) => (
                  <button key={t.id} onClick={() => setSelectedTask(t)} className="flex items-center w-full gap-3 px-2 py-2.5 text-sm text-left rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="w-20 font-medium capitalize truncate shrink-0 text-foreground">{t.action}</span>
                    <span className="flex-1 text-xs truncate text-muted-foreground">{taskPayload(t).itemName ?? t.output ?? taskPayload(t).reason}</span>
                    <TaskStatusBadge status={t.status} />
                    <span className="w-20 text-xs text-right shrink-0 text-muted-foreground">{new Date(t.createdAt).toLocaleDateString()}</span>
                  </button>
                ))}
                {tasks.length > 5 && <Button size="sm" variant="ghost" className="mt-1 text-muted-foreground" onClick={() => setAllTasks((v) => !v)}>{allTasks ? 'Show less' : `Show all ${tasks.length}`}</Button>}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Used by" icon={UserRound}>
            {canEdit ? (
              <Dropdown label="Person who uses this PC" value={machine.assignedEmployeeId ?? ''} disabled={assign.isPending}
                onChange={(employeeId) => assign.mutate({ id: machine.id, employeeId: employeeId || null })}
                options={[['', 'Nobody'], ...employees.map((e) => [e.id, e.name] as const)]} />
            ) : <p className="text-sm text-foreground">{machine.assignedEmployeeName ?? 'Nobody'}</p>}
          </Panel>

          <Panel title="Details" icon={Monitor}>
            <dl className="space-y-2.5 text-sm">
              <Detail name="IP address" value={machine.ipAddress} mono />
              <Detail name="MAC address" value={machine.macAddress} mono />
              <Detail name="System" value={machine.os} />
              <Detail name="CPU" value={machine.cpu} />
              <Detail name="Added" value={new Date(machine.registeredAt).toLocaleDateString()} />
            </dl>
            <Button asChild size="sm" variant="outline" className="w-full mt-4"><Link to={`/machines?view=plan&find=${machine.id}`}><MapPin size={13} /> Show on floor plan</Link></Button>
          </Panel>

          {isAdmin && (
            <Panel title="Admin only">
              <div className="grid gap-2">
                <Button variant="outline" size="sm" onClick={() => setAsk('reset')}>Reset agent key</Button>
                <Button variant="outline" size="sm" className="text-red-400" onClick={() => setAsk('remove')}>Remove this PC</Button>
              </div>
            </Panel>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!ask} onClose={() => setAsk(null)} action={ask === 'reset' ? 'Reset key' : 'Remove PC'}
        title={ask === 'reset' ? `Reset the key of ${machine.hostname}?` : `Remove ${machine.hostname}?`}
        onConfirm={async () => {
          if (ask === 'reset') { await resetKey.mutateAsync(machine.id); return; }
          await remove.mutateAsync(machine.id);
          navigate('/machines', { replace: true });
        }}
      >
        {ask === 'reset'
          ? 'Use this after reinstalling the PC. Its old key stops working, and the next PC that registers with this MAC address gets a new one.'
          : 'Its tasks and CPU and RAM history are deleted too. This cannot be undone. The PC must be offline and off the floor plan.'}
      </ConfirmDialog>

      {selectedTask && <TaskDetailDialog task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </div>
  );
}

const speed = (kb: number) => kb >= 1000 ? `${(kb / 1000).toFixed(1)} MB/s` : `${kb} KB/s`;

function Panel({ title, icon: Icon, children }: { title: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <section className="p-5 rounded-2xl bg-card ring-1 ring-foreground/10">
      <h2 className="flex items-center gap-2 mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground">{Icon && <Icon size={14} />}{title}</h2>
      {children}
    </section>
  );
}

/** A number that is live while the PC is online. With `pct` it also gets a bar. */
function Meter({ icon: Icon, label, pct, text, note }: { icon: LucideIcon; label: string; pct?: number | null; text?: ReactNode; note?: string }) {
  const [color, bar] = pct == null ? ['text-foreground', ''] : pct > 80 ? ['text-red-400', 'bg-red-400'] : pct > 60 ? ['text-amber-400', 'bg-amber-400'] : ['text-emerald-400', 'bg-emerald-400'];
  return (
    <section className="flex flex-col gap-3 p-5 rounded-2xl bg-card ring-1 ring-foreground/10">
      <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-muted-foreground"><Icon size={14} />{label}</h2>
      <div className={cn('text-2xl font-bold tabular-nums', color)}>
        {pct != null ? `${pct}%` : text ?? <span className="text-muted-foreground">—</span>}
        {note && <span className="ml-2 text-xs font-normal text-muted-foreground">{note}</span>}
      </div>
      {pct != null && <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full transition-all duration-300', bar)} style={{ width: `${pct}%` }} /></div>}
    </section>
  );
}

function Detail({ name, value, mono }: { name: string; value: string | null; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground shrink-0">{name}</dt>
      <dd className={cn('min-w-0 text-right break-words text-foreground', mono && 'font-mono text-xs leading-5')}>{value ?? '—'}</dd>
    </div>
  );
}
