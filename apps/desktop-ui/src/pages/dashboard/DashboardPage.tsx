import { Monitor, Users, Package, Cpu, MemoryStick, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployees } from '@/features/employees/useEmployees';
import { useInventory } from '@/features/inventory/useInventory';
import { useTasks } from '@/features/tasks/useTasks';
import { useMachineStore } from '@/store/machineStore';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: machines = [] } = useMachines();
  const { data: employees = [] } = useEmployees();
  const { data: items = [] } = useInventory();
  const { data: tasksData } = useTasks(1, 5);
  const tasks = tasksData?.items ?? [];
  const liveStatus  = useMachineStore((s) => s.liveStatus);
  const liveMetrics = useMachineStore((s) => s.liveMetrics);

  const getStatus = (m: { id: string; status: string }) =>
    (liveStatus[m.id] as string | undefined) ?? m.status;

  const online  = machines.filter((m) => getStatus(m) === 'Online').length;
  const offline = machines.filter((m) => getStatus(m) === 'Offline').length;
  const pending = machines.filter((m) => getStatus(m) === 'Pending').length;

  const onlineIds = machines.filter((m) => getStatus(m) === 'Online').map((m) => m.id);
  const metricValues = onlineIds.map((id) => liveMetrics[id]).filter(Boolean);
  const avgCpu = metricValues.length
    ? Math.round(metricValues.reduce((s, m) => s + (m!.cpuPct ?? 0), 0) / metricValues.length)
    : null;
  const avgRam = metricValues.length
    ? Math.round(metricValues.reduce((s, m) => s + (m!.ramPct ?? 0), 0) / metricValues.length)
    : null;

  const now = Date.now();
  const attention = machines
    .filter((m) => {
      if (getStatus(m) !== 'Offline') return false;
      if (!m.lastSeenAt) return false;
      return now - new Date(m.lastSeenAt).getTime() < 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => new Date(b.lastSeenAt!).getTime() - new Date(a.lastSeenAt!).getTime());

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-lg font-semibold">Dashboard</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">System overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Monitor} label="Total Machines" value={machines.length} delta={`${online} online`} color="text-blue-400" />
        <StatCard icon={Monitor} label="Online"         value={online}          delta={`${machines.length} total`}  color="text-emerald-400" />
        <StatCard icon={Users}   label="Employees"      value={employees.length} delta="registered"       color="text-violet-400" />
        <StatCard icon={Package} label="Inventory"      value={items.length}    delta="items tracked"    color="text-amber-400" />
      </div>

      {/* Mid row: fleet health + attention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live fleet health */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
              Live Fleet Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {machines.length === 0 ? (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">No machines registered.</p>
            ) : (
              <>
                <div className="space-y-2">
                  <StatusRow label="Online"  count={online}  total={machines.length} color="bg-emerald-500" />
                  <StatusRow label="Offline" count={offline} total={machines.length} color="bg-[hsl(var(--muted-foreground))]/40" />
                  <StatusRow label="Pending" count={pending} total={machines.length} color="bg-amber-500" />
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <MetricGauge icon={Cpu}         label="Avg CPU" value={avgCpu} />
                  <MetricGauge icon={MemoryStick} label="Avg RAM" value={avgRam} />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Needs attention */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
              Needs Attention
            </CardTitle>
            {attention.length > 0 && (
              <Badge variant="warning" className="text-[10px] px-1.5 py-0">{attention.length}</Badge>
            )}
          </CardHeader>
          <CardContent>
            {attention.length === 0 ? (
              <div className="flex items-center gap-2 text-[hsl(var(--muted-foreground))] text-sm py-3">
                <CheckCircle size={15} className="text-emerald-500 shrink-0" />
                All machines are healthy
              </div>
            ) : (
              <div className="space-y-1">
                {attention.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => navigate(`/machines/${m.id}`)}
                    className="w-full flex items-center gap-2 text-sm hover:bg-[hsl(var(--accent))]/50 rounded-[var(--radius)] px-2 py-1.5 transition-colors text-left"
                  >
                    <AlertTriangle size={13} className="text-amber-400 shrink-0" />
                    <span className="truncate font-mono text-xs">{m.hostname}</span>
                    <span className="text-xs text-[hsl(var(--muted-foreground))] ml-auto shrink-0">
                      {m.lastSeenAt ? timeAgo(m.lastSeenAt) : '—'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent tasks */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            Recent Tasks
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <p className="text-sm text-[hsl(var(--muted-foreground))] py-2">No tasks yet.</p>
          ) : (
            <div className="divide-y divide-[hsl(var(--border))]/50">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 text-sm py-2.5 first:pt-0 last:pb-0">
                  <TaskStatusIcon status={t.status} />
                  <span className="capitalize font-medium w-20 shrink-0 text-xs">{t.action}</span>
                  <span className="text-[hsl(var(--muted-foreground))] truncate flex-1 text-xs font-mono">
                    {t.machineHostname ?? t.machineId.slice(0, 8)}
                  </span>
                  <TaskStatusBadge status={t.status} />
                  <span className="text-xs text-[hsl(var(--muted-foreground))]/60 shrink-0">
                    {new Date(t.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, delta, color,
}: { icon: React.ElementType; label: string; value: number; delta: string; color: string }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium text-[hsl(var(--muted-foreground))]">{label}</CardTitle>
        <Icon size={14} className={color} />
      </CardHeader>
      <CardContent>
        <p className={`text-2xl font-bold ${color}`}>{value}</p>
        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{delta}</p>
      </CardContent>
    </Card>
  );
}

function StatusRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="text-[hsl(var(--muted-foreground))] w-14">{label}</span>
      <div className="flex-1 h-1.5 bg-[hsl(var(--muted))] rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[hsl(var(--muted-foreground))] w-6 text-right">{count}</span>
    </div>
  );
}

function MetricGauge({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number | null }) {
  const color = value == null
    ? 'text-[hsl(var(--muted-foreground))]/40'
    : value > 80 ? 'text-red-400'
    : value > 60 ? 'text-amber-400'
    : 'text-emerald-400';
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30 p-3">
      <Icon size={15} className={color} />
      <div>
        <p className="text-xs text-[hsl(var(--muted-foreground))]">{label}</p>
        <p className={`text-lg font-bold leading-none mt-0.5 ${color}`}>{value != null ? `${value}%` : '—'}</p>
      </div>
    </div>
  );
}

function TaskStatusIcon({ status }: { status: string }) {
  if (status === 'Completed') return <CheckCircle size={13} className="text-emerald-400 shrink-0" />;
  if (status === 'Failed')    return <XCircle     size={13} className="text-red-400 shrink-0" />;
  return <Clock size={13} className="text-amber-400 shrink-0" />;
}

function TaskStatusBadge({ status }: { status: string }) {
  const variant = status === 'Completed' ? 'success'
    : status === 'Failed'  ? 'danger'
    : status === 'Running' ? 'secondary'
    : 'warning';
  return <Badge variant={variant as 'success' | 'danger' | 'secondary' | 'warning'}>{status}</Badge>;
}
