import { useState } from 'react';
import type { Machine, MachineStatus } from '@enterprise-it/shared';
import { useMachineStore } from '@/store/machineStore';
import { useDispatchTask } from './useDispatchTask';
import { useMachineSubscription } from './useMachineSubscription';
import { Cpu, HardDrive, MemoryStick, Wifi, ChevronDown, Power, RefreshCw, Loader2 } from 'lucide-react';

const statusConfig: Record<MachineStatus, { label: string; dot: string; text: string }> = {
  Online:  { label: 'Online',  dot: 'bg-emerald-400', text: 'text-emerald-400' },
  Offline: { label: 'Offline', dot: 'bg-slate-500',   text: 'text-slate-500'   },
  Pending: { label: 'Pending', dot: 'bg-amber-400',   text: 'text-amber-400'   },
};

const ACTIONS = [
  { action: 'restart',  label: 'Restart',  icon: RefreshCw, danger: false },
  { action: 'shutdown', label: 'Shutdown', icon: Power,     danger: true  },
];

interface Props {
  machine: Machine;
}

export function MachineCard({ machine }: Props) {
  useMachineSubscription(machine.id);
  const liveStatus = useMachineStore((s) => s.liveStatus[machine.id]);
  const metrics    = useMachineStore((s) => s.liveMetrics[machine.id]);
  const [menuOpen, setMenuOpen] = useState(false);
  const { dispatch, isPending } = useDispatchTask(machine.id);

  const status = liveStatus ?? (machine.status as MachineStatus);
  const cfg    = statusConfig[status] ?? statusConfig.Offline;
  const isOnline = status === 'Online';

  const lastSeen = machine.lastSeenAt
    ? new Date(machine.lastSeenAt).toLocaleTimeString()
    : '—';

  async function handleAction(action: string) {
    setMenuOpen(false);
    await dispatch(action);
  }

  return (
    <div className="bg-surface-raised border border-slate-700/50 rounded-xl p-4 hover:border-slate-600/60 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-100 truncate">{machine.hostname}</p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{machine.ipAddress ?? machine.macAddress}</p>
        </div>
        <span className={`flex items-center gap-1.5 text-xs font-medium ${cfg.text} shrink-0 ml-2`}>
          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${status === 'Online' ? 'animate-pulse' : ''}`} />
          {cfg.label}
        </span>
      </div>

      {/* Metrics */}
      {metrics ? (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <MetricPill icon={Cpu}         label="CPU"  value={`${metrics.cpuPct ?? '—'}%`} />
          <MetricPill icon={MemoryStick} label="RAM"  value={`${metrics.ramPct ?? '—'}%`} />
          <MetricPill icon={HardDrive}   label="Disk" value={`${metrics.diskGb ?? '—'} GB`} />
          <MetricPill icon={Wifi}        label="↑"    value={metrics.netUp != null ? `${metrics.netUp} kb/s` : '—'} />
        </div>
      ) : (
        <p className="text-xs text-slate-600 mt-3">No metrics received yet</p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-3">
        <p className="text-xs text-slate-600">Last seen {lastSeen}</p>

        {/* Action menu */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            disabled={!isOnline || isPending}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-slate-200 bg-surface hover:bg-slate-700/60 border border-slate-700/50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isPending
              ? <Loader2 size={11} className="animate-spin" />
              : <ChevronDown size={11} />}
            Actions
          </button>

          {menuOpen && (
            <>
              {/* Backdrop */}
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 bottom-8 z-20 w-36 bg-surface-raised border border-slate-700 rounded-lg shadow-xl overflow-hidden">
                {ACTIONS.map(({ action, label, icon: Icon, danger }) => (
                  <button
                    key={action}
                    onClick={() => handleAction(action)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors ${
                      danger
                        ? 'text-red-400 hover:bg-red-500/10'
                        : 'text-slate-300 hover:bg-slate-700/50'
                    }`}
                  >
                    <Icon size={12} />
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricPill({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 bg-surface rounded-lg px-2 py-1.5">
      <Icon size={11} className="text-slate-500 shrink-0" />
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-xs text-slate-300 ml-auto font-mono">{value}</span>
    </div>
  );
}
