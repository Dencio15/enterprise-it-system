import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Monitor, Cpu, MemoryStick, HardDrive, ArrowUp, ArrowDown,
  RefreshCw, CheckCircle, XCircle, ClipboardList, Signal, Power, ScrollText, Loader2,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useMachines } from '@/features/machines/useMachines';
import { useMachineTasks, useUpdateTaskStatus } from '@/features/tasks/useTasks';
import { useMachineMetrics, type MetricPoint } from '@/features/machines/useMachineMetrics';
import { useMachineStore } from '@/store/machineStore';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { useDispatchTask } from '@/features/machines/useDispatchTask';
import type { TaskDto } from '@enterprise-it/shared';

interface EventLogEntry { time: string; level: string; source: string; id: number; message: string; }
interface EventLogsResult { entries: EventLogEntry[]; }

export function MachineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  useMachineSubscription(id);

  const { data: machines = [] } = useMachines();
  const { data: tasksData, isLoading: tasksLoading } = useMachineTasks(id, 1, 30);
  const tasks      = tasksData?.items ?? [];
  const liveMetrics = useMachineStore((s) => id ? s.liveMetrics[id] : undefined);
  const liveStatus  = useMachineStore((s) => id ? s.liveStatus[id] : undefined);
  const { data: metrics = [] } = useMachineMetrics(id, 60);
  const [selectedTask, setSelectedTask] = useState<TaskDto | null>(null);
  const { dispatch, isPending: dispatching } = useDispatchTask(id ?? '');

  // ── Ping state ────────────────────────────────────────────────────────────
  const [pingTaskId, setPingTaskId]   = useState<string | null>(null);
  const [pingStart, setPingStart]     = useState(0);
  const [pingResult, setPingResult]   = useState<string | null>(null);
  const [pingLoading, setPingLoading] = useState(false);

  // ── Event logs state ──────────────────────────────────────────────────────
  const [logsTaskId, setLogsTaskId]   = useState<string | null>(null);
  const [logsResult, setLogsResult]   = useState<EventLogEntry[] | null>(null);
  const [logsError, setLogsError]     = useState<string | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsOpen, setLogsOpen]       = useState(false);

  // Fast-poll while waiting for task results
  useEffect(() => {
    if (!pingTaskId && !logsTaskId) return;
    const timer = setInterval(() => {
      qc.invalidateQueries({ queryKey: ['tasks', 'machine', id] });
    }, 2000);
    return () => clearInterval(timer);
  }, [pingTaskId, logsTaskId, id, qc]);

  // Detect ping completion
  useEffect(() => {
    if (!pingTaskId) return;
    const task = tasks.find((t) => t.id === pingTaskId);
    if (!task) return;
    if (task.status === 'Completed') {
      setPingResult(`~${Date.now() - pingStart}ms`);
      setPingLoading(false);
      setPingTaskId(null);
    } else if (task.status === 'Failed') {
      setPingResult('unreachable');
      setPingLoading(false);
      setPingTaskId(null);
    }
  }, [tasks, pingTaskId, pingStart]);

  // Detect event logs completion
  useEffect(() => {
    if (!logsTaskId) return;
    const task = tasks.find((t) => t.id === logsTaskId);
    if (!task) return;
    if (task.status === 'Completed') {
      setLogsLoading(false);
      setLogsTaskId(null);
      if (task.output) {
        try {
          const parsed = JSON.parse(task.output) as EventLogEntry[] | EventLogsResult;
          const entries = Array.isArray(parsed) ? parsed : parsed.entries ?? [];
          setLogsResult(entries);
          setLogsOpen(true);
        } catch {
          setLogsError('Failed to parse event log response.');
        }
      }
    } else if (task.status === 'Failed') {
      setLogsLoading(false);
      setLogsTaskId(null);
      setLogsError(task.output ?? 'Failed to retrieve event logs.');
    }
  }, [tasks, logsTaskId]);

  async function handlePing() {
    setPingResult(null);
    setPingLoading(true);
    const start = Date.now();
    setPingStart(start);
    const task = await dispatch('ping');
    if (task) setPingTaskId(task.id);
    else { setPingLoading(false); setPingResult('failed'); }
  }

  async function handleGetLogs() {
    setLogsResult(null);
    setLogsError(null);
    setLogsLoading(true);
    const task = await dispatch('getEventLogs');
    if (task) setLogsTaskId(task.id);
    else { setLogsLoading(false); setLogsError('Failed to dispatch task.'); }
  }

  async function handleShutdown() {
    await dispatch('shutdown');
  }

  const machine = machines.find((m) => m.id === id);
  if (!machine) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-[hsl(var(--muted-foreground))]">
        <Monitor size={32} className="opacity-20" />
        <p className="text-sm">Machine not found.</p>
        <button onClick={() => navigate('/machines')} className="text-xs text-blue-400 hover:text-blue-300 underline">
          Back to Machines
        </button>
      </div>
    );
  }

  const status   = liveStatus ?? machine.status;
  const isOnline = status === 'Online';
  const statusCls = status === 'Online'  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : status === 'Pending' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  :                        'bg-[hsl(var(--muted))]/50 text-[hsl(var(--muted-foreground))] border-[hsl(var(--border))]';
  const dotCls = status === 'Online' ? 'bg-emerald-400 animate-pulse' : status === 'Pending' ? 'bg-amber-400' : 'bg-[hsl(var(--muted-foreground))]';

  const cpu  = liveMetrics?.cpuPct  ?? null;
  const ram  = liveMetrics?.ramPct  ?? null;
  const disk = liveMetrics?.diskGb  ?? null;
  const up   = liveMetrics?.netUp   ?? null;
  const down = liveMetrics?.netDown ?? null;

  const pingVariant = !pingResult ? 'secondary'
    : pingResult === 'unreachable' || pingResult === 'failed' ? 'danger'
    : parseInt(pingResult) > 500 ? 'warning'
    : 'success';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/machines')} className="h-8 w-8">
          <ArrowLeft size={15} />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-lg font-semibold truncate">{machine.hostname}</h1>
            <span className={`flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border shrink-0 ${statusCls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
              {status}
            </span>
            {/* Ping result badge */}
            {(pingLoading || pingResult) && (
              pingLoading ? (
                <span className="flex items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
                  <Loader2 size={11} className="animate-spin" /> Pinging…
                </span>
              ) : (
                <Badge variant={pingVariant as 'success' | 'warning' | 'danger' | 'secondary'}>
                  <Signal size={10} className="mr-1" />{pingResult}
                </Badge>
              )
            )}
          </div>
          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{machine.ipAddress ?? machine.macAddress}</p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handlePing} disabled={!isOnline || pingLoading || dispatching}>
            {pingLoading ? <Loader2 size={13} className="animate-spin" /> : <Signal size={13} />}
            Ping
          </Button>
          <Button variant="outline" size="sm" onClick={handleGetLogs} disabled={!isOnline || logsLoading || dispatching}>
            {logsLoading ? <Loader2 size={13} className="animate-spin" /> : <ScrollText size={13} />}
            Event Logs
          </Button>
          <Button variant="destructive" size="sm" onClick={handleShutdown} disabled={!isOnline || dispatching}>
            <Power size={13} />
            Shutdown
          </Button>
        </div>
      </div>

      {logsError && (
        <div className="rounded-[var(--radius)] border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {logsError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Machine Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Machine Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Hostname"    value={machine.hostname} />
            <InfoRow label="IP Address"  value={machine.ipAddress ?? '—'} />
            <InfoRow label="MAC Address" value={machine.macAddress} />
            <InfoRow label="OS"          value={machine.os ?? '—'} />
            <InfoRow label="CPU"         value={machine.cpu ?? '—'} />
            <InfoRow label="RAM"         value={machine.ramMb ? `${Math.round(machine.ramMb / 1024)} GB` : '—'} />
            <InfoRow label="Employee"    value={machine.assignedEmployeeName ?? 'Unassigned'} />
            <InfoRow label="Registered"  value={new Date(machine.registeredAt).toLocaleDateString()} />
            <InfoRow label="Last Seen"   value={machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleTimeString() : '—'} />
          </CardContent>
        </Card>

        {/* Live Metrics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-2">
              Live Metrics
              {liveMetrics && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {liveMetrics ? (
              <div className="space-y-3">
                <GaugeBar icon={Cpu}         label="CPU"      pct={cpu}  unit="%" color={gaugeColor(cpu)} />
                <GaugeBar icon={MemoryStick} label="RAM"      pct={ram}  unit="%" color={gaugeColor(ram)} />
                <GaugeBar icon={HardDrive}   label="Disk"     value={disk != null ? `${disk} GB` : '—'} />
                <GaugeBar icon={ArrowUp}     label="Upload"   value={up   != null ? `${up} kb/s` : '—'} />
                <GaugeBar icon={ArrowDown}   label="Download" value={down != null ? `${down} kb/s` : '—'} />
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[hsl(var(--muted-foreground))] text-sm py-4">
                <RefreshCw size={14} className="animate-spin" />
                Waiting for metrics…
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Metrics History */}
      {metrics.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Metrics History</CardTitle>
          </CardHeader>
          <CardContent>
            <MetricsSparkline metrics={metrics} />
          </CardContent>
        </Card>
      )}

      {/* Task History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-2">
            <ClipboardList size={14} />
            Task History
            {tasks.length > 0 && (
              <span className="ml-auto text-[10px] text-[hsl(var(--muted-foreground))] bg-[hsl(var(--muted))] px-1.5 py-0.5 rounded-full">
                {tasks.length}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tasksLoading ? (
            <div className="flex items-center gap-2 text-[hsl(var(--muted-foreground))] text-sm py-2">
              <RefreshCw size={12} className="animate-spin" /> Loading tasks…
            </div>
          ) : tasks.length === 0 ? (
            <p className="text-sm text-[hsl(var(--muted-foreground))] py-2">No tasks for this machine.</p>
          ) : (
            <div className="space-y-1">
              {tasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTask(t)}
                  className="w-full flex items-center gap-3 text-xs py-2 px-2 rounded-[var(--radius)] hover:bg-[hsl(var(--accent))]/50 transition-colors border border-transparent hover:border-[hsl(var(--border))] text-left"
                >
                  <TaskDot status={t.status} />
                  <span className="capitalize font-medium w-20 shrink-0">{t.action}</span>
                  <TaskBadge status={t.status} />
                  {t.output && <span className="text-[hsl(var(--muted-foreground))] truncate flex-1">{t.output}</span>}
                  <span className="text-[hsl(var(--muted-foreground))]/50 shrink-0 ml-auto">{new Date(t.createdAt).toLocaleString()}</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Task detail dialog */}
      {selectedTask && (
        <TaskDetailDialog task={selectedTask} onClose={() => setSelectedTask(null)} />
      )}

      {/* Event Logs dialog */}
      <Dialog open={logsOpen} onOpenChange={setLogsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScrollText size={16} />
              Event Viewer — {machine.hostname}
            </DialogTitle>
            <DialogDescription>System event log entries (last 20)</DialogDescription>
          </DialogHeader>
          <Separator />
          <div className="flex-1 overflow-y-auto space-y-1.5 py-1 min-h-0">
            {logsResult && logsResult.length === 0 && (
              <p className="text-sm text-[hsl(var(--muted-foreground))] py-4 text-center">No log entries found.</p>
            )}
            {logsResult?.map((entry, i) => (
              <div key={i} className="rounded-[var(--radius)] border border-[hsl(var(--border))] p-2.5 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))]/60 font-mono">{entry.time}</span>
                  <EventLevelBadge level={entry.level} />
                  <span className="text-[10px] text-[hsl(var(--muted-foreground))] font-mono truncate">
                    {entry.source} (ID: {entry.id})
                  </span>
                </div>
                <p className="text-xs text-[hsl(var(--foreground))]/80 leading-relaxed line-clamp-2">{entry.message}</p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setLogsOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TaskDetailDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const [output, setOutput] = useState('');
  const update    = useUpdateTaskStatus();
  const isPending = task.status === 'Pending' || task.status === 'Running';

  function handleUpdate(status: 'completed' | 'failed') {
    update.mutate({ id: task.id, status, output: output || undefined }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 capitalize">
            {task.action} Task <TaskBadge status={task.status} />
          </DialogTitle>
          <DialogDescription>Created {new Date(task.createdAt).toLocaleString()}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          {task.payload && (
            <div className="space-y-1">
              <p className="text-[hsl(var(--muted-foreground))]">Payload</p>
              <pre className="bg-[hsl(var(--muted))]/30 rounded-[var(--radius)] p-3 text-[10px] overflow-auto max-h-32 whitespace-pre-wrap">
                {(() => { try { return JSON.stringify(JSON.parse(task.payload), null, 2); } catch { return task.payload; } })()}
              </pre>
            </div>
          )}
          {task.output && (
            <div className="space-y-1">
              <p className="text-[hsl(var(--muted-foreground))]">Output</p>
              <p className="bg-[hsl(var(--muted))]/30 rounded-[var(--radius)] p-3 text-[10px]">{task.output}</p>
            </div>
          )}
          {isPending && (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">Output / note (optional)</p>
              <Textarea
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                rows={2}
                placeholder="e.g. completed successfully"
                className="text-[11px]"
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          {isPending && (
            <>
              <Button variant="destructive" size="sm" onClick={() => handleUpdate('failed')} disabled={update.isPending}>
                <XCircle size={12} /> Mark Failed
              </Button>
              <Button size="sm" onClick={() => handleUpdate('completed')} disabled={update.isPending}
                className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <CheckCircle size={12} /> Mark Complete
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MetricsSparkline({ metrics }: { metrics: MetricPoint[] }) {
  const W = 100, H = 40, pad = 2;
  const n = metrics.length;

  function toPoints(values: (number | null)[], maxVal: number): string {
    if (maxVal === 0 || n < 2) return '';
    return values.map((v, i) => {
      if (v == null) return null;
      const x = pad + (i / (n - 1)) * (W - pad * 2);
      const y = H - pad - (v / maxVal) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).filter(Boolean).join(' ');
  }

  const cpuPts = toPoints(metrics.map((m) => m.cpuPct), 100);
  const ramPts = toPoints(metrics.map((m) => m.ramPct), 100);
  const allBw  = metrics.flatMap((m) => [m.netUpKbps ?? 0, m.netDnKbps ?? 0]);
  const maxBw  = Math.max(...allBw, 1);
  const upPts  = toPoints(metrics.map((m) => m.netUpKbps), maxBw);
  const dnPts  = toPoints(metrics.map((m) => m.netDnKbps), maxBw);
  const latest = metrics[metrics.length - 1];

  const gridLines = [0.25, 0.5, 0.75].map((f) => (
    <line key={f} x1={pad} y1={H - pad - f * (H - pad * 2)} x2={W - pad} y2={H - pad - f * (H - pad * 2)}
      stroke="rgba(100,116,139,0.12)" strokeWidth="0.5" />
  ));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-[10px] font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">CPU / RAM</p>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16 overflow-visible" preserveAspectRatio="none">
          {gridLines}
          {cpuPts && <polyline points={cpuPts} fill="none" stroke="#34d399" strokeWidth="1" strokeLinejoin="round" />}
          {ramPts && <polyline points={ramPts} fill="none" stroke="#60a5fa" strokeWidth="1" strokeLinejoin="round" />}
        </svg>
        <div className="flex items-center gap-4 text-[10px]">
          <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]">
            <span className="w-3 h-px bg-emerald-400 inline-block" /> CPU {latest?.cpuPct != null ? `${latest.cpuPct}%` : '—'}
          </span>
          <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]">
            <span className="w-3 h-px bg-blue-400 inline-block" /> RAM {latest?.ramPct != null ? `${latest.ramPct}%` : '—'}
          </span>
          <span className="ml-auto text-[hsl(var(--muted-foreground))]/50">{n} points</span>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-[10px] font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Bandwidth</p>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16 overflow-visible" preserveAspectRatio="none">
          {gridLines}
          {upPts && <polyline points={upPts} fill="none" stroke="#f97316" strokeWidth="1" strokeLinejoin="round" />}
          {dnPts && <polyline points={dnPts} fill="none" stroke="#a78bfa" strokeWidth="1" strokeLinejoin="round" />}
        </svg>
        <div className="flex items-center gap-4 text-[10px]">
          <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]">
            <span className="w-3 h-px bg-orange-400 inline-block" /> ↑ {latest?.netUpKbps != null ? `${latest.netUpKbps} kb/s` : '—'}
          </span>
          <span className="flex items-center gap-1.5 text-[hsl(var(--muted-foreground))]">
            <span className="w-3 h-px bg-violet-400 inline-block" /> ↓ {latest?.netDnKbps != null ? `${latest.netDnKbps} kb/s` : '—'}
          </span>
          <span className="ml-auto text-[hsl(var(--muted-foreground))]/50">peak {maxBw} kb/s</span>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-[hsl(var(--muted-foreground))] shrink-0">{label}</span>
      <span className="text-xs text-right truncate">{value}</span>
    </div>
  );
}

function gaugeColor(pct: number | null): string {
  if (pct == null) return 'hsl(var(--muted-foreground))';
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
          <Icon size={12} className="text-[hsl(var(--muted-foreground))]" />
          <span className="text-xs text-[hsl(var(--muted-foreground))]">{label}</span>
        </div>
        <span className="text-xs font-mono" style={{ color: color ?? 'hsl(var(--muted-foreground))' }}>
          {value ?? (pct != null ? `${pct}${unit ?? ''}` : '—')}
        </span>
      </div>
      {pct != null && (
        <div className="h-1 bg-[hsl(var(--muted))]/50 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
      )}
    </div>
  );
}

function EventLevelBadge({ level }: { level: string }) {
  const l = level?.toLowerCase() ?? '';
  const variant = l.includes('error') || l.includes('critical') ? 'danger'
    : l.includes('warn') ? 'warning'
    : 'secondary';
  return <Badge variant={variant}>{level || 'Info'}</Badge>;
}

function TaskDot({ status }: { status: string }) {
  const cls = status === 'Completed' ? 'bg-emerald-400' : status === 'Failed' ? 'bg-red-400' : 'bg-amber-400';
  return <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cls}`} />;
}

function TaskBadge({ status }: { status: string }) {
  const variant = status === 'Completed' ? 'success' : status === 'Failed' ? 'danger'
    : status === 'Running' ? 'secondary' : 'warning';
  return <Badge variant={variant as 'success' | 'danger' | 'secondary' | 'warning'}>{status}</Badge>;
}
