import { Monitor, Users, Package, Cpu, MemoryStick, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployees } from '@/features/employees/useEmployees';
import { useInventory } from '@/features/inventory/useInventory';
import { useTasks } from '@/features/tasks/useTasks';
import { useMachineStore } from '@/store/machineStore';
import { Card, CardContent } from '@/components/ui/card';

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

  // Average live metrics across online machines
  const onlineIds = machines.filter((m) => getStatus(m) === 'Online').map((m) => m.id);
  const metricValues = onlineIds.map((id) => liveMetrics[id]).filter(Boolean);
  const avgCpu = metricValues.length ? Math.round(metricValues.reduce((s, m) => s + (m!.cpuPct ?? 0), 0) / metricValues.length) : null;
  const avgRam = metricValues.length ? Math.round(metricValues.reduce((s, m) => s + (m!.ramPct ?? 0), 0) / metricValues.length) : null;

  // Machines requiring attention: offline + seen in last 24h, sorted most-recent first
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
      <div>
        <h1 className="text-lg font-semibold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">System overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Monitor} label="Total Machines" value={machines.length} color="text-blue-400" />
        <StatCard icon={Monitor} label="Online" value={online} color="text-emerald-400" />
        <StatCard icon={Users}   label="Employees"     value={employees.length} color="text-violet-400" />
        <StatCard icon={Package} label="Inventory"     value={items.length}     color="text-amber-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Fleet health */}
        <Card>
          <CardContent className="pt-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Live Fleet Health</h2>
            <div className="space-y-3">
              <MachineStatusBar online={online} offline={offline} pending={pending} total={machines.length} />
              <div className="grid grid-cols-2 gap-3 mt-4">
                <MetricGauge icon={Cpu} label="Avg CPU" value={avgCpu} />
                <MetricGauge icon={MemoryStick} label="Avg RAM" value={avgRam} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attention needed */}
        <Card>
          <CardContent className="pt-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Needs Attention
              {attention.length > 0 && (
                <span className="ml-2 px-1.5 py-0.5 bg-amber-500/20 text-amber-400 rounded text-xs normal-case">
                  {attention.length}
                </span>
              )}
            </h2>
            {attention.length === 0 ? (
              <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
                <CheckCircle size={16} className="text-emerald-500" />
                All machines are healthy
              </div>
            ) : (
              <div className="space-y-2">
                {attention.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => navigate(`/machines/${m.id}`)}
                    className="w-full flex items-center gap-2 text-sm text-foreground hover:bg-muted rounded-lg px-2 py-1.5 transition-colors text-left"
                  >
                    <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                    <span className="truncate font-mono text-xs">{m.hostname}</span>
                    <span className="text-xs text-muted-foreground ml-auto shrink-0">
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
        <CardContent className="pt-4">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">Recent Tasks</h2>
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No tasks yet.</p>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 text-sm">
                  <TaskStatusIcon status={t.status} />
                  <span className="text-foreground capitalize font-medium w-20 shrink-0">{t.action}</span>
                  <span className="text-muted-foreground truncate flex-1">{t.machineHostname ?? t.machineId.slice(0, 8)}</span>
                  <TaskStatusBadge status={t.status} />
                  <span className="text-xs text-muted-foreground/70 shrink-0">{new Date(t.createdAt).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center gap-2 mb-3">
          <Icon size={16} className={color} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className={`text-2xl font-bold ${color}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function MachineStatusBar({ online, offline, pending, total }: { online: number; offline: number; pending: number; total: number }) {
  if (total === 0) return <p className="text-sm text-muted-foreground">No machines registered.</p>;
  return (
    <div className="space-y-2">
      <StatusRow label="Online"  count={online}  total={total} color="bg-emerald-500" />
      <StatusRow label="Offline" count={offline} total={total} color="bg-muted-foreground/50" />
      <StatusRow label="Pending" count={pending} total={total} color="bg-amber-500"   />
    </div>
  );
}

function StatusRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="text-muted-foreground w-14">{label}</span>
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-muted-foreground w-6 text-right">{count}</span>
    </div>
  );
}

function MetricGauge({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number | null }) {
  const color = value == null ? 'text-muted-foreground/40' : value > 80 ? 'text-red-400' : value > 60 ? 'text-amber-400' : 'text-emerald-400';
  return (
    <div className="bg-background rounded-lg p-3 flex items-center gap-3">
      <Icon size={16} className={color} />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-lg font-bold ${color}`}>{value != null ? `${value}%` : '—'}</p>
      </div>
    </div>
  );
}

function TaskStatusIcon({ status }: { status: string }) {
  if (status === 'Completed') return <CheckCircle size={14} className="text-emerald-400 shrink-0" />;
  if (status === 'Failed')    return <XCircle     size={14} className="text-red-400 shrink-0" />;
  return <Clock size={14} className="text-amber-400 shrink-0" />;
}

function TaskStatusBadge({ status }: { status: string }) {
  const cls = {
    Completed: 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40',
    Failed:    'bg-red-900/40 text-red-400 border-red-700/40',
    Running:   'bg-blue-900/40 text-blue-400 border-blue-700/40',
    Pending:   'bg-amber-900/40 text-amber-400 border-amber-700/40',
  }[status] ?? 'bg-muted text-muted-foreground border-border';
  return <span className={`text-xs px-1.5 py-0.5 rounded border ${cls}`}>{status}</span>;
}
