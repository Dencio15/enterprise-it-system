import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Machine, MachineStatus } from '@enterprise-it/shared';
import { useMachineStore } from '@/store/machineStore';
import { useDispatchTask } from './useDispatchTask';
import { useMachineSubscription } from './useMachineSubscription';
import { useMachineTasks } from '@/features/tasks/useTasks';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Cpu, HardDrive, MemoryStick, Wifi, Power, RefreshCw, Loader2, MoreHorizontal, Signal } from 'lucide-react';

const statusConfig: Record<MachineStatus, { label: string; dot: string; text: string }> = {
  Online:  { label: 'Online',  dot: 'bg-emerald-400', text: 'text-emerald-400' },
  Offline: { label: 'Offline', dot: 'bg-[hsl(var(--muted-foreground))]', text: 'text-[hsl(var(--muted-foreground))]' },
  Pending: { label: 'Pending', dot: 'bg-amber-400',   text: 'text-amber-400'   },
};

interface PingState { taskId: string | null; startMs: number; result: string | null; loading: boolean; }

interface Props { machine: Machine; }

export function MachineCard({ machine }: Props) {
  useMachineSubscription(machine.id);
  const liveStatus = useMachineStore((s) => s.liveStatus[machine.id]);
  const metrics    = useMachineStore((s) => s.liveMetrics[machine.id]);
  const { dispatch, isPending } = useDispatchTask(machine.id);
  const qc = useQueryClient();

  const [ping, setPing] = useState<PingState>({ taskId: null, startMs: 0, result: null, loading: false });

  const { data: tasksData } = useMachineTasks(
    ping.taskId ? machine.id : undefined,
    1, 10,
  );
  const tasks = tasksData?.items ?? [];

  // Poll tasks faster while waiting for ping
  useEffect(() => {
    if (!ping.taskId || !ping.loading) return;
    const timer = setInterval(() => {
      qc.invalidateQueries({ queryKey: ['tasks', 'machine', machine.id] });
    }, 2000);
    return () => clearInterval(timer);
  }, [ping.taskId, ping.loading, machine.id, qc]);

  // Detect ping task completion
  useEffect(() => {
    if (!ping.taskId) return;
    const task = tasks.find((t) => t.id === ping.taskId);
    if (!task) return;
    if (task.status === 'Completed') {
      const elapsed = Date.now() - ping.startMs;
      setPing((p) => ({ ...p, taskId: null, loading: false, result: `~${elapsed}ms` }));
    } else if (task.status === 'Failed') {
      setPing((p) => ({ ...p, taskId: null, loading: false, result: 'unreachable' }));
    }
  }, [tasks, ping.taskId, ping.startMs]);

  const status   = liveStatus ?? (machine.status as MachineStatus);
  const cfg      = statusConfig[status] ?? statusConfig.Offline;
  const isOnline = status === 'Online';
  const lastSeen = machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleTimeString() : '—';

  async function handleAction(action: string) {
    if (action === 'ping') {
      setPing({ taskId: null, startMs: Date.now(), result: null, loading: true });
      const task = await dispatch('ping');
      if (task) {
        setPing((p) => ({ ...p, taskId: task.id }));
      } else {
        setPing((p) => ({ ...p, loading: false, result: 'failed' }));
      }
      return;
    }
    await dispatch(action);
  }

  const pingVariant = !ping.result ? 'secondary'
    : ping.result === 'unreachable' || ping.result === 'failed' ? 'danger'
    : parseInt(ping.result) > 500 ? 'warning'
    : 'success';

  return (
    <div className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-[var(--radius)] p-4 hover:border-[hsl(var(--border))]/80 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate">{machine.hostname}</p>
          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 truncate">
            {machine.ipAddress ?? machine.macAddress}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          <span className={`flex items-center gap-1.5 text-xs font-medium ${cfg.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${status === 'Online' ? 'animate-pulse' : ''}`} />
            {cfg.label}
          </span>
        </div>
      </div>

      {/* Ping badge */}
      {(ping.loading || ping.result) && (
        <div className="mb-2 flex items-center gap-1.5">
          <Signal size={11} className="text-[hsl(var(--muted-foreground))]" />
          {ping.loading ? (
            <span className="text-[10px] text-[hsl(var(--muted-foreground))] flex items-center gap-1">
              <Loader2 size={10} className="animate-spin" /> Pinging…
            </span>
          ) : (
            <Badge variant={pingVariant as 'success' | 'warning' | 'danger' | 'secondary'}>
              {ping.result}
            </Badge>
          )}
        </div>
      )}

      {/* Metrics */}
      {metrics ? (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <MetricPill icon={Cpu}         label="CPU"  value={`${metrics.cpuPct ?? '—'}%`} />
          <MetricPill icon={MemoryStick} label="RAM"  value={`${metrics.ramPct ?? '—'}%`} />
          <MetricPill icon={HardDrive}   label="Disk" value={`${metrics.diskGb ?? '—'} GB`} />
          <MetricPill icon={Wifi}        label="↑"    value={metrics.netUp != null ? `${metrics.netUp} kb/s` : '—'} />
        </div>
      ) : (
        <p className="text-xs text-[hsl(var(--muted-foreground))]/40 mt-3">No metrics received yet</p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-3">
        <p className="text-xs text-[hsl(var(--muted-foreground))]/50">Last seen {lastSeen}</p>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              disabled={isPending}
              className="flex items-center gap-1 px-2 py-1 text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] bg-[hsl(var(--accent))]/0 hover:bg-[hsl(var(--accent))] border border-[hsl(var(--border))] rounded-[var(--radius)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isPending ? <Loader2 size={11} className="animate-spin" /> : <MoreHorizontal size={11} />}
              Actions
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={4} className="w-40">
            <DropdownMenuLabel>Machine actions</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleAction('ping')}
              disabled={!isOnline || ping.loading}
              className="cursor-pointer"
            >
              <Signal size={13} />
              Ping
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleAction('restart')}
              disabled={!isOnline}
              className="cursor-pointer"
            >
              <RefreshCw size={13} />
              Restart
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleAction('shutdown')}
              disabled={!isOnline}
              className="cursor-pointer text-red-400 focus:text-red-400 focus:bg-red-500/10"
            >
              <Power size={13} />
              Shutdown
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function MetricPill({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 bg-[hsl(var(--accent))]/50 rounded-[var(--radius)] px-2 py-1.5">
      <Icon size={11} className="text-[hsl(var(--muted-foreground))] shrink-0" />
      <span className="text-xs text-[hsl(var(--muted-foreground))]">{label}</span>
      <span className="text-xs ml-auto font-mono">{value}</span>
    </div>
  );
}
