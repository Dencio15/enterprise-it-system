import type { ElementType } from 'react';
import { useMemo } from 'react';
import {
  Monitor, Users, Package, Cpu, MemoryStick,
  CheckCircle, AlertTriangle, AlertCircle,
  LayoutGrid, ClipboardList, FileCheck, ArrowRight, Info,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployees } from '@/features/employees/useEmployees';
import { useInventory } from '@/features/inventory/useInventory';
import { useTasks } from '@/features/tasks/useTasks';
import { useMachineStore } from '@/store/machineStore';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

type Severity = 'critical' | 'warning' | 'info';

interface AttentionItem {
  id: string;
  hostname: string;
  reason: string;
  detail: string;
  severity: Severity;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: machines = [], isLoading: mlLoading } = useMachines();
  const { data: employees = [] }                       = useEmployees();
  const { data: items = [] }                           = useInventory();
  const { data: tasksData }                            = useTasks(1, 10);
  const tasks       = tasksData?.items ?? [];
  const liveStatus  = useMachineStore((s) => s.liveStatus);
  const liveMetrics = useMachineStore((s) => s.liveMetrics);

  const hasLiveData = Object.keys(liveMetrics).length > 0;

  const getStatus = (id: string, fallback: string) =>
    (liveStatus[id] as string | undefined) ?? fallback;

  // ── Fleet status counts ───────────────────────────────────────────────────
  const online  = machines.filter((m) => getStatus(m.id, m.status) === 'Online').length;
  const offline = machines.filter((m) => getStatus(m.id, m.status) === 'Offline').length;
  const pending = machines.filter((m) => getStatus(m.id, m.status) === 'Pending').length;

  // ── Average CPU/RAM across online machines ────────────────────────────────
  const { avgCpu, avgRam } = useMemo(() => {
    const ids = machines.filter((m) => getStatus(m.id, m.status) === 'Online').map((m) => m.id);
    const vals = ids.map((id) => liveMetrics[id]).filter(Boolean);
    if (!vals.length) return { avgCpu: null, avgRam: null };
    return {
      avgCpu: Math.round(vals.reduce((s, m) => s + (m!.cpuPct ?? 0), 0) / vals.length),
      avgRam: Math.round(vals.reduce((s, m) => s + (m!.ramPct ?? 0), 0) / vals.length),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machines, liveMetrics, liveStatus]);

  // ── KPI sub-values ────────────────────────────────────────────────────────
  const assignedMachineCount = machines.filter((m) => m.assignedEmployeeId).length;
  const inventoryAttention   = items.filter((i) => i.status === 'Under Repair' || i.status === 'Lost').length;
  const activeTasks          = tasks.filter((t) => t.status === 'Pending' || t.status === 'Running').length;

  // ── Needs-attention list ──────────────────────────────────────────────────
  const attentionItems = useMemo<AttentionItem[]>(() => {
    const now = Date.now();
    const result: AttentionItem[] = [];

    for (const m of machines) {
      const st = getStatus(m.id, m.status);

      // Offline recently
      if (st === 'Offline' && m.lastSeenAt) {
        const age = now - new Date(m.lastSeenAt).getTime();
        if (age < 24 * 3600_000) {
          result.push({
            id: m.id, hostname: m.hostname,
            reason: 'Offline',
            detail: timeAgo(m.lastSeenAt),
            severity: age < 2 * 3600_000 ? 'critical' : 'warning',
          });
        }
      }

      // Pending registration
      if (st === 'Pending') {
        result.push({ id: m.id, hostname: m.hostname, reason: 'Awaiting setup', detail: 'Pending', severity: 'info' });
      }

      // High CPU/RAM
      const metrics = liveMetrics[m.id];
      if (metrics?.cpuPct != null && metrics.cpuPct > 80) {
        result.push({
          id: m.id, hostname: m.hostname,
          reason: 'High CPU',
          detail: `${metrics.cpuPct}%`,
          severity: metrics.cpuPct > 90 ? 'critical' : 'warning',
        });
      }
      if (metrics?.ramPct != null && metrics.ramPct > 85) {
        result.push({
          id: m.id, hostname: m.hostname,
          reason: 'High RAM',
          detail: `${metrics.ramPct}%`,
          severity: metrics.ramPct > 92 ? 'critical' : 'warning',
        });
      }
    }

    const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
    return result.sort((a, b) => order[a.severity] - order[b.severity]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machines, liveMetrics, liveStatus]);

  const criticalCount = attentionItems.filter((i) => i.severity === 'critical').length;
  const warningCount  = attentionItems.filter((i) => i.severity === 'warning').length;

  const noMachines = !mlLoading && machines.length === 0;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold text-foreground">Dashboard</h1>
            {hasLiveData && (
              <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-900/20 border border-emerald-700/25 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Operations overview</p>
        </div>
        {criticalCount > 0 && (
          <span className="flex items-center gap-1.5 text-xs text-red-400 bg-red-900/20 border border-red-700/25 px-2.5 py-1 rounded-lg">
            <AlertCircle size={12} />
            {criticalCount} critical issue{criticalCount !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={Monitor} label="Machines" value={machines.length}
          sub={machines.length > 0 ? `${online} online · ${Math.round((online / machines.length) * 100)}%` : 'None registered'}
          subColor={online === machines.length && machines.length > 0 ? 'text-emerald-400' : 'text-muted-foreground'}
          color="text-blue-400"
          onClick={() => navigate('/machines')}
        />
        <KpiCard
          icon={Users} label="Employees" value={employees.length}
          sub={`${assignedMachineCount} machine${assignedMachineCount !== 1 ? 's' : ''} assigned`}
          color="text-violet-400"
          onClick={() => navigate('/employees')}
        />
        <KpiCard
          icon={Package} label="Inventory" value={items.length}
          sub={inventoryAttention > 0 ? `${inventoryAttention} need attention` : 'All items OK'}
          subColor={inventoryAttention > 0 ? 'text-amber-400' : 'text-muted-foreground'}
          color="text-amber-400"
          onClick={() => navigate('/inventory')}
        />
        <KpiCard
          icon={ClipboardList} label="Active Tasks" value={activeTasks}
          sub={`${tasks.filter((t) => t.status === 'Completed').length} completed recently`}
          subColor={activeTasks > 0 ? 'text-amber-400' : 'text-muted-foreground'}
          color={activeTasks > 0 ? 'text-amber-400' : 'text-muted-foreground'}
          onClick={() => navigate('/tasks')}
        />
      </div>

      {/* Empty state */}
      {noMachines ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
              <Monitor size={22} className="text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No machines registered yet</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                Deploy the agent on workstations or servers — they will appear here automatically on first startup.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => navigate('/machines')}>
              <LayoutGrid size={13} /> Open Floor Plan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Fleet health + Attention */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Fleet health */}
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fleet Health</h2>
                  <button onClick={() => navigate('/machines')} className="text-[10px] text-muted-foreground/60 hover:text-foreground transition-colors flex items-center gap-1">
                    All machines <ArrowRight size={9} />
                  </button>
                </div>

                {/* Distribution bar */}
                <div className="h-2 rounded-full overflow-hidden flex gap-px mb-3">
                  {machines.length > 0 ? (
                    <>
                      {online  > 0 && <div className="bg-emerald-500 transition-all" style={{ flex: online }} />}
                      {pending > 0 && <div className="bg-amber-500  transition-all" style={{ flex: pending }} />}
                      {offline > 0 && <div className="bg-muted-foreground/30 transition-all" style={{ flex: offline }} />}
                    </>
                  ) : (
                    <div className="bg-muted flex-1" />
                  )}
                </div>

                {/* Counts */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <FleetStat label="Online"  count={online}  color="text-emerald-400" dot="bg-emerald-400" />
                  <FleetStat label="Pending" count={pending} color="text-amber-400"   dot="bg-amber-400" />
                  <FleetStat label="Offline" count={offline} color="text-muted-foreground" dot="bg-muted-foreground/40" />
                </div>

                {/* Avg metrics */}
                <div className="grid grid-cols-2 gap-2">
                  <AvgMetric icon={Cpu}         label="Avg CPU" value={avgCpu} />
                  <AvgMetric icon={MemoryStick} label="Avg RAM" value={avgRam} />
                </div>

                {/* Summary badge */}
                <div className={cn('mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded-lg',
                  attentionItems.length === 0
                    ? 'bg-emerald-900/15 text-emerald-400 border border-emerald-700/20'
                    : criticalCount > 0
                      ? 'bg-red-900/15 text-red-400 border border-red-700/20'
                      : 'bg-amber-900/15 text-amber-400 border border-amber-700/20')}>
                  {attentionItems.length === 0 ? (
                    <><CheckCircle size={12} /> Fleet healthy — all machines nominal</>
                  ) : (
                    <>
                      <AlertTriangle size={12} />
                      {criticalCount > 0 && <span>{criticalCount} critical</span>}
                      {criticalCount > 0 && warningCount > 0 && <span className="opacity-50">·</span>}
                      {warningCount  > 0 && <span>{warningCount} warning{warningCount !== 1 ? 's' : ''}</span>}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Needs Attention */}
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Needs Attention</h2>
                  {attentionItems.length > 0 && (
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {attentionItems.length}
                    </span>
                  )}
                </div>

                {attentionItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-6 gap-2 text-center">
                    <CheckCircle size={20} className="text-emerald-500/60" />
                    <p className="text-xs text-muted-foreground">No issues detected</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {attentionItems.slice(0, 8).map((item, i) => (
                      <button
                        key={`${item.id}-${i}`}
                        onClick={() => navigate(`/machines/${item.id}`)}
                        className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-muted transition-colors text-left"
                      >
                        <SeverityBadge severity={item.severity} />
                        <span className="text-xs font-mono text-foreground truncate flex-1">{item.hostname}</span>
                        <span className="text-xs text-muted-foreground shrink-0">{item.reason}</span>
                        <span className={cn('text-[11px] font-medium shrink-0 tabular-nums',
                          item.severity === 'critical' ? 'text-red-400' : item.severity === 'warning' ? 'text-amber-400' : 'text-blue-400')}>
                          {item.detail}
                        </span>
                      </button>
                    ))}
                    {attentionItems.length > 8 && (
                      <p className="text-[10px] text-muted-foreground text-center pt-1">
                        +{attentionItems.length - 8} more
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Activity feed */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Recent Activity</h2>
                <button onClick={() => navigate('/tasks')} className="text-[10px] text-muted-foreground/60 hover:text-foreground transition-colors flex items-center gap-1">
                  All tasks <ArrowRight size={9} />
                </button>
              </div>

              {tasks.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">No task activity yet.</p>
              ) : (
                <div>
                  <div className="grid grid-cols-[16px_1fr_auto_80px_80px] gap-x-3 px-2 pb-2 border-b border-border">
                    <span />
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">Machine</span>
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">Action</span>
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">Status</span>
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider text-right">When</span>
                  </div>
                  <div className="space-y-px mt-1">
                    {tasks.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => navigate(`/machines/${t.machineId}`)}
                        className="w-full grid grid-cols-[16px_1fr_auto_80px_80px] gap-x-3 items-center px-2 py-2 rounded-lg hover:bg-muted transition-colors text-left"
                      >
                        <TaskDot status={t.status} />
                        <span className="text-xs font-mono text-foreground truncate">{t.machineHostname ?? t.machineId.slice(0, 12)}</span>
                        <span className="text-xs text-muted-foreground capitalize">{t.action}</span>
                        <TaskBadge status={t.status} />
                        <span className="text-[10px] text-muted-foreground/60 text-right">{timeAgo(t.createdAt)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <QuickAction icon={LayoutGrid}   label="Floor Plan"  sub="Manage layout"    onClick={() => navigate('/machines')} />
        <QuickAction icon={Monitor}      label="Machines"    sub="Fleet overview"   onClick={() => navigate('/machines')} />
        <QuickAction icon={Users}        label="Employees"   sub="People & roles"   onClick={() => navigate('/employees')} />
        <QuickAction icon={FileCheck}    label="Forms"       sub="Requests & tasks" onClick={() => navigate('/forms')} />
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const s = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// ─── Components ───────────────────────────────────────────────────────────────

function KpiCard({ icon: Icon, label, value, sub, subColor, color, onClick }: {
  icon: ElementType; label: string; value: number;
  sub?: string; subColor?: string; color: string;
  onClick?: () => void;
}) {
  return (
    <Card className="cursor-pointer hover:bg-muted/20 transition-colors" onClick={onClick}>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center gap-1.5 mb-2">
          <Icon size={13} className={color} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className={cn('text-2xl font-bold tabular-nums', color)}>{value}</p>
        {sub && <p className={cn('text-[11px] mt-1 leading-tight', subColor ?? 'text-muted-foreground')}>{sub}</p>}
      </CardContent>
    </Card>
  );
}

function FleetStat({ label, count, color, dot }: { label: string; count: number; color: string; dot: string }) {
  return (
    <div className="bg-muted/30 rounded-lg px-3 py-2">
      <div className="flex items-center gap-1.5 mb-1">
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dot)} />
        <span className="text-[10px] text-muted-foreground">{label}</span>
      </div>
      <p className={cn('text-lg font-semibold tabular-nums', color)}>{count}</p>
    </div>
  );
}

function AvgMetric({ icon: Icon, label, value }: { icon: ElementType; label: string; value: number | null }) {
  const color = value == null ? 'text-muted-foreground/40'
              : value > 80    ? 'text-red-400'
              : value > 60    ? 'text-amber-400'
              :                 'text-emerald-400';
  return (
    <div className="bg-muted/30 rounded-lg px-3 py-2 flex items-center gap-2.5">
      <Icon size={14} className={color} />
      <div>
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className={cn('text-base font-semibold tabular-nums', color)}>{value != null ? `${value}%` : '—'}</p>
      </div>
    </div>
  );
}

const SEVERITY_STYLES: Record<Severity, string> = {
  critical: 'bg-red-900/30 text-red-400 border-red-700/30',
  warning:  'bg-amber-900/30 text-amber-400 border-amber-700/30',
  info:     'bg-blue-900/30 text-blue-400 border-blue-700/30',
};

const SEVERITY_ICONS: Record<Severity, ElementType> = {
  critical: AlertCircle,
  warning:  AlertTriangle,
  info:     Info,
};

function SeverityBadge({ severity }: { severity: Severity }) {
  const Icon = SEVERITY_ICONS[severity];
  return (
    <span className={cn('flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] shrink-0', SEVERITY_STYLES[severity])}>
      <Icon size={9} />
      <span className="capitalize">{severity}</span>
    </span>
  );
}

const TASK_BADGE_CLS: Record<string, string> = {
  Completed: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
  Failed:    'bg-red-900/30 text-red-400 border-red-700/30',
  Running:   'bg-blue-900/30 text-blue-400 border-blue-700/30',
  Pending:   'bg-amber-900/30 text-amber-400 border-amber-700/30',
};

function TaskBadge({ status }: { status: string }) {
  return (
    <span className={cn('px-1.5 py-0.5 rounded border text-[10px] shrink-0', TASK_BADGE_CLS[status] ?? 'bg-muted text-muted-foreground border-border')}>
      {status}
    </span>
  );
}

function TaskDot({ status }: { status: string }) {
  const cls = status === 'Completed' ? 'bg-emerald-400'
            : status === 'Failed'    ? 'bg-red-400'
            :                          'bg-amber-400';
  return <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', cls)} />;
}

function QuickAction({ icon: Icon, label, sub, onClick }: {
  icon: ElementType; label: string; sub: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border bg-card hover:bg-muted/40 transition-colors text-left"
    >
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Icon size={14} className="text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-foreground">{label}</p>
        <p className="text-[10px] text-muted-foreground">{sub}</p>
      </div>
    </button>
  );
}
