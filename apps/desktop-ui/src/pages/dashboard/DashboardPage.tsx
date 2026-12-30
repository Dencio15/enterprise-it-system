import { Button } from '@/components/ui/button';
import { usePermissions } from '@/lib/permissions';
import { TaskStatusBadge } from '@/features/tasks/taskInfo';
import type { ReactNode } from 'react';
import { ArrowUpRight, CheckCircle, ClipboardList, Cpu, HardDrive, KeyRound, LifeBuoy, Map as MapIcon, MemoryStick, Monitor, Package, PackagePlus, TriangleAlert, UserPlus, Users, WifiOff, type LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployees } from '@/features/employees/useEmployees';
import { useInventory } from '@/features/inventory/useInventory';
import { useTasks } from '@/features/tasks/useTasks';
import { useMachineSubscriptions } from '@/features/machines/useMachineSubscription';
import { useMachineAlerts } from '@/features/machines/useMachineAlerts';
import { useMachineStore } from '@/store/machineStore';
import type { MachineAlert } from '@enterprise-it/shared';
import { cn } from '@/lib/utils';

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
  const { isAdmin, canEdit, canEditPeople } = usePermissions();
  const { data: machines = [], isLoading, isError } = useMachines();
  const { data: employees } = useEmployees();
  const { data: items } = useInventory();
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
  useMachineSubscriptions(onlineIds);
  const metricValues = onlineIds.map((id) => liveMetrics[id]).filter(Boolean);
  const avgCpu = metricValues.length ? Math.round(metricValues.reduce((s, m) => s + (m!.cpuPct ?? 0), 0) / metricValues.length) : null;
  const avgRam = metricValues.length ? Math.round(metricValues.reduce((s, m) => s + (m!.ramPct ?? 0), 0) / metricValues.length) : null;

  const { data: alerts = [], isLoading: alertsLoading, isError: alertsError } = useMachineAlerts();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">How your PCs, people and items are doing right now</p>
        </div>
        <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
          {canEdit && <Quick to="/tickets?new=1" icon={LifeBuoy}>New ticket</Quick>}
          {canEditPeople && <Quick to="/employees?new=1" icon={UserPlus}>Add employee</Quick>}
          {canEdit && <Quick to="/inventory?new=1" icon={PackagePlus}>Add item</Quick>}
          {isAdmin && <Quick to="/users?new=1" icon={KeyRound}>New user</Quick>}
          <Quick to="/machines?view=plan" icon={MapIcon}>Floor plan</Quick>
        </nav>
      </div>

      {isError && (
        <p role="alert" className="text-sm text-red-400">
          Couldn't load machines. The numbers below may be missing or out of date.
        </p>
      )}

      {/* Bento grid: one big tile, two small ones, two medium */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[minmax(9.5rem,auto)]">
        <Tile title="Machines" icon={Monitor} to="/machines" className="md:col-span-2 lg:row-span-2">
          <p className="text-4xl font-bold text-foreground">
            {isLoading ? '—' : online}<span className="ml-2 text-base font-normal text-muted-foreground">of {machines.length} online</span>
          </p>
          <div className="mt-auto"><MachineStatusBar online={online} offline={offline} pending={pending} total={machines.length} /></div>
          <div className="grid grid-cols-2 gap-3">
            <MetricGauge icon={Cpu} label="Avg CPU" value={avgCpu} />
            <MetricGauge icon={MemoryStick} label="Avg RAM" value={avgRam} />
          </div>
        </Tile>

        <Tile title="Employees" icon={Users} to="/employees"><BigNumber value={employees?.length} color="text-violet-400" /></Tile>
        <Tile title="Inventory" icon={Package} to="/inventory"><BigNumber value={items?.length} color="text-amber-400" /></Tile>

        <Tile title="Needs attention" icon={TriangleAlert} count={alerts.length} className="md:col-span-2 lg:row-span-2">
          {alertsError && alerts.length > 0 && <p role="alert" className="text-xs text-red-400">Couldn't refresh. This list may be out of date.</p>}
          {alerts.length === 0 ? (
            <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
              {isLoading || alertsLoading ? 'Loading…' : isError || alertsError ? 'Machine status unknown' : machines.length === 0 ? 'No machines registered.' : (
                <><CheckCircle size={16} className="text-emerald-500" /> Nothing needs attention</>
              )}
            </div>
          ) : (
            <div className="-mx-2 overflow-y-auto max-h-72">
              {alerts.map((a) => (
                <button key={`${a.machineId} ${a.kind}`} onClick={() => navigate(`/machines/${a.machineId}`)}
                  className="flex items-center w-full gap-2 px-2 py-2 text-left transition-colors rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <AlertIcon kind={a.kind} />
                  <span className="font-mono text-xs truncate text-foreground">{a.hostname}</span>
                  <span className="ml-auto text-xs shrink-0 text-muted-foreground">{alertText(a)}</span>
                </button>
              ))}
            </div>
          )}
        </Tile>

        <Tile title="Recent tasks" icon={ClipboardList} to="/tasks" className="md:col-span-2">
          {tasks.length === 0 ? <p className="text-sm text-muted-foreground">No tasks yet.</p> : (
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 text-sm">
                  <span className="w-20 font-medium capitalize truncate shrink-0 text-foreground">{t.action}</span>
                  <span className="flex-1 font-mono text-xs truncate text-muted-foreground">{t.machineHostname ?? t.machineId.slice(0, 8)}</span>
                  <TaskStatusBadge status={t.status} />
                  <span className="w-14 text-xs text-right shrink-0 text-muted-foreground">{timeAgo(t.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </Tile>
      </div>
    </div>
  );
}

function Quick({ to, icon: Icon, children }: { to: string; icon: LucideIcon; children: ReactNode }) {
  return <Button asChild size="sm" variant="outline"><Link to={to}><Icon size={13} /> {children}</Link></Button>;
}

/** One box of the bento grid. With `to` its title opens that page. */
function Tile({ title, icon: Icon, to, count, className, children }: { title: string; icon: LucideIcon; to?: string; count?: number; className?: string; children: ReactNode }) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10', className)}>
      <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
        <Icon size={14} />
        {to ? <Link to={to} className="flex items-center flex-1 gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{title} <ArrowUpRight size={14} className="ml-auto" /></Link> : title}
        {!!count && <span className="px-1.5 py-0.5 ml-auto bg-amber-500/20 text-amber-400 rounded-full">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

function BigNumber({ value, color }: { value?: number; color: string }) {
  return <p className={`mt-auto text-4xl font-bold ${color}`}>{value ?? '—'}</p>;
}

function AlertIcon({ kind }: { kind: MachineAlert['kind'] }) {
  const [Icon, color] = { offline: [WifiOff, 'text-red-400'], disk: [HardDrive, 'text-red-400'], cpu: [Cpu, 'text-amber-400'] }[kind] as [typeof Cpu, string];
  return <Icon size={14} className={`${color} shrink-0`} />;
}

function alertText(a: MachineAlert): string {
  if (a.kind === 'disk') return `Disk almost full, ${a.value}% free`;
  if (a.kind === 'cpu') return `CPU ${a.value}% for 10+ min`;
  return `Offline, seen ${a.since ? timeAgo(a.since) : 'long ago'}`;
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
