import { LoadingState, ErrorState } from '@/components/PageState';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useState } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Monitor, Cpu, MemoryStick, HardDrive, ArrowUp, ArrowDown, RefreshCw, ClipboardList } from 'lucide-react';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { useEmployees } from '@/features/employees/useEmployees';
import { useAssignEmployee, useDeleteMachine, useResetMachineKey } from '@/features/machines/useMachineAdmin';
import { usePermissions } from '@/lib/permissions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useMachines } from '@/features/machines/useMachines';
import { useMachineTasks } from '@/features/tasks/useTasks';
import { useMachineMetrics } from '@/features/machines/useMachineMetrics';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { MachineActions } from '@/features/machines/MachineActions';
import { useMachineStore } from '@/store/machineStore';
import type { TaskDto } from '@enterprise-it/shared';

export function MachineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const openedDirectly = useLocation().key === 'default';
  const { data: machines = [], isLoading, isError, error, refetch } = useMachines();
  const { data: tasksData, isLoading: tasksLoading } = useMachineTasks(id, 1, 30);
  const tasks = tasksData?.items ?? [];
  const liveMetrics = useMachineStore((s) => id ? s.liveMetrics[id] : undefined);
  const liveStatus  = useMachineStore((s) => id ? s.liveStatus[id] : undefined);

  useMachineSubscription(id);
  const { data: metrics = [] } = useMachineMetrics(id, 60);
  const [selectedTask, setSelectedTask] = useState<TaskDto | null>(null);

  const machine = machines.find((m) => m.id === id);
  const { isAdmin, canEdit } = usePermissions();
  const { data: employees = [] } = useEmployees();
  const assign = useAssignEmployee();
  const resetKey = useResetMachineKey();
  const remove = useDeleteMachine();
  const [ask, setAsk] = useState<'reset' | 'remove' | null>(null);

  if (isLoading) return <LoadingState what="this PC" />;
  if (!machine && isError) return <ErrorState what="this PC" error={error} onRetry={refetch} />;
  if (!machine) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <Monitor size={32} className="text-muted-foreground/40" />
        <p className="text-sm">This PC does not exist. It may have been removed.</p>
        <button onClick={() => navigate('/machines')} className="text-xs text-blue-400 hover:text-blue-300 underline">
          Back to Machines
        </button>
      </div>
    );
  }

  const status = liveStatus ?? machine.status;
  const statusCls = status === 'Online'  ? 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40' :
                    status === 'Pending' ? 'bg-amber-900/40 text-amber-400 border-amber-700/40' :
                                           'bg-muted text-muted-foreground border-border';
  const dotCls = status === 'Online' ? 'bg-emerald-400 animate-pulse' : status === 'Pending' ? 'bg-amber-400' : 'bg-slate-500';

  const cpu  = liveMetrics?.cpuPct  ?? null;
  const ram  = liveMetrics?.ramPct  ?? null;
  const disk = liveMetrics?.diskGb  ?? null;
  const up   = liveMetrics?.netUp   ?? null;
  const down = liveMetrics?.netDown ?? null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Back" className="h-7 w-7" onClick={() => openedDirectly ? navigate('/machines') : navigate(-1)}>
          <ArrowLeft size={16} />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold text-foreground truncate">{machine.hostname}</h1>
            <span className={`flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border shrink-0 ${statusCls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
              {status}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{machine.ipAddress ?? machine.macAddress}</p>
        </div>
        {canEdit && <MachineActions machineId={machine.id} hostname={machine.hostname} online={status === 'Online'} />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Machine Info */}
        <Card>
          <CardContent className="pt-4 space-y-3">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Machine Info</h2>
            <InfoRow label="Hostname"    value={machine.hostname} />
            <InfoRow label="IP Address"  value={machine.ipAddress ?? '—'} />
            <InfoRow label="MAC Address" value={machine.macAddress} />
            <InfoRow label="OS"          value={machine.os ?? '—'} />
            <InfoRow label="CPU Model"   value={machine.cpu ?? '—'} />
            <InfoRow label="RAM"         value={machine.ramMb ? `${Math.round(machine.ramMb / 1024)} GB` : '—'} />
            {canEdit ? (
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="machine-employee" className="text-xs text-muted-foreground shrink-0">Employee</label>
                <select id="machine-employee" value={machine.assignedEmployeeId ?? ''} disabled={assign.isPending}
                  onChange={(e) => assign.mutate({ id: machine.id, employeeId: e.target.value || null })}
                  className="h-7 max-w-[60%] rounded-md border border-input bg-transparent px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">Unassigned</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </div>
            ) : <InfoRow label="Employee" value={machine.assignedEmployeeName ?? 'Unassigned'} />}
            <InfoRow label="Registered"  value={new Date(machine.registeredAt).toLocaleDateString()} />
            <InfoRow label="Last Seen"   value={machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleTimeString() : '—'} />
          </CardContent>
        </Card>

        {/* Live Metrics */}
        <Card>
          <CardContent className="pt-4 space-y-3">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              Live Metrics
              {liveMetrics && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
            </h2>
            {liveMetrics ? (
              <div className="space-y-3">
                <GaugeBar icon={Cpu}         label="CPU"      pct={cpu}  unit="%" color={gaugeColor(cpu)} />
                <GaugeBar icon={MemoryStick} label="RAM"      pct={ram}  unit="%" color={gaugeColor(ram)} />
                <GaugeBar icon={HardDrive}   label="Disk size" value={disk != null ? `${disk} GB` : '—'} />
                <GaugeBar icon={ArrowUp}     label="Upload"   value={up   != null ? `${up} KB/s` : '—'} />
                <GaugeBar icon={ArrowDown}   label="Download" value={down != null ? `${down} KB/s` : '—'} />
              </div>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
                <RefreshCw size={14} className="animate-spin" />
                Waiting for metrics…
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Metrics History Chart */}
      {metrics.length > 1 && (
        <Card>
          <CardContent className="pt-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Metrics History</h2>
            <MetricsSparkline metrics={metrics} />
          </CardContent>
        </Card>
      )}

      {/* Task History */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardList size={14} className="text-muted-foreground" />
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Task History</h2>
            {tasks.length > 0 && (
              <span className="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                {tasks.length}
              </span>
            )}
          </div>

          {tasksLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-2">
              <RefreshCw size={12} className="animate-spin" />
              Loading tasks…
            </div>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No tasks for this machine.</p>
          ) : (
            <div className="space-y-1">
              {tasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTask(t)}
                  className="w-full flex items-center gap-3 text-xs py-2 px-2 rounded-lg hover:bg-muted transition-colors border border-transparent hover:border-border text-left"
                >
                  <TaskDot status={t.status} />
                  <span className="text-foreground capitalize font-medium w-16 shrink-0">{t.action}</span>
                  <TaskBadge status={t.status} />
                  {t.output && <span className="text-muted-foreground truncate flex-1">{t.output}</span>}
                  <span className="text-muted-foreground/70 shrink-0 ml-auto">{new Date(t.createdAt).toLocaleString()}</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isAdmin && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAsk('reset')}>Reset agent key</Button>
          <Button variant="outline" size="sm" className="text-red-400" onClick={() => setAsk('remove')}>Remove this PC</Button>
        </div>
      )}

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

      {/* Task detail dialog */}
      {selectedTask && (
        <TaskDetailDialog
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </div>
  );
}

function MetricsSparkline({ metrics }: { metrics: Array<{ cpuPct: number | null; ramPct: number | null }> }) {
  const W = 100, H = 40, pad = 2;
  const n = metrics.length;

  function toPoints(values: (number | null)[]): string {
    return values
      .map((v, i) => {
        if (v == null) return null;
        const x = pad + (i / (n - 1)) * (W - pad * 2);
        const y = H - pad - (v / 100) * (H - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .filter(Boolean)
      .join(' ');
  }

  const cpuPts = toPoints(metrics.map((m) => m.cpuPct));
  const ramPts = toPoints(metrics.map((m) => m.ramPct));
  const latest = metrics[metrics.length - 1];

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16 overflow-visible" preserveAspectRatio="none">
        {/* Grid lines */}
        {[25, 50, 75].map((y) => (
          <line key={y} x1={pad} y1={H - pad - (y / 100) * (H - pad * 2)} x2={W - pad} y2={H - pad - (y / 100) * (H - pad * 2)}
            stroke="rgba(100,116,139,0.15)" strokeWidth="0.5" />
        ))}
        {cpuPts && <polyline points={cpuPts} fill="none" stroke="#34d399" strokeWidth="1" strokeLinejoin="round" />}
        {ramPts && <polyline points={ramPts} fill="none" stroke="#60a5fa" strokeWidth="1" strokeLinejoin="round" />}
      </svg>
      <div className="flex items-center gap-4 text-[10px]">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-3 h-px bg-emerald-400 inline-block" />
          CPU {latest?.cpuPct != null ? `${latest.cpuPct}%` : '—'}
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-3 h-px bg-blue-400 inline-block" />
          RAM {latest?.ramPct != null ? `${latest.ramPct}%` : '—'}
        </span>
        <span className="ml-auto text-muted-foreground/70">{n} data points</span>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className="text-xs text-foreground text-right truncate">{value}</span>
    </div>
  );
}

function gaugeColor(pct: number | null): string {
  if (pct == null) return '#475569';
  if (pct > 80) return '#f87171';
  if (pct > 60) return '#fbbf24';
  return '#34d399';
}

function GaugeBar({ icon: Icon, label, pct, unit, value, color }: {
  icon: React.ElementType; label: string;
  pct?: number | null; unit?: string; value?: string; color?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Icon size={12} className="text-muted-foreground" />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <span className="text-xs font-mono" style={{ color: color ?? '#94a3b8' }}>
          {value ?? (pct != null ? `${pct}${unit ?? ''}` : '—')}
        </span>
      </div>
      {pct != null && (
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
      )}
    </div>
  );
}

function TaskDot({ status }: { status: string }) {
  const cls = status === 'Completed' ? 'bg-emerald-400' : status === 'Failed' ? 'bg-red-400' : 'bg-amber-400';
  return <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cls}`} />;
}

function TaskBadge({ status }: { status: string }) {
  const cls = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
    Running:   'bg-blue-900/40 text-blue-400 border-blue-700/40',
    Pending:   'bg-amber-900/40 text-amber-400 border-amber-700/40',
  }[status] ?? 'bg-muted text-muted-foreground border-border';
  return <span className={`px-1.5 py-0.5 rounded border text-[10px] ${cls}`}>{status}</span>;
}
