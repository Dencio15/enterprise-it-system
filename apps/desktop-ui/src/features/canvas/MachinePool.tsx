import { useEffect, useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { Machine, MachineStatus } from '@enterprise-it/shared';
import { useMachineStore } from '@/store/machineStore';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';

type StatusFilter = 'all' | 'Online' | 'Offline' | 'Pending';

interface Props {
  machines: Machine[];
  placedMachineIds: Set<string>;
  manageMode: boolean;
}

export function MachinePool({ machines, placedMachineIds, manageMode }: Props) {
  const [search, setSearch]     = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter]     = useState<StatusFilter>('all');
  const liveStatus = useMachineStore((s) => s.liveStatus);

  const unplaced = machines.filter((m) => !placedMachineIds.has(m.id));

  const getStatus = (m: Machine) => (liveStatus[m.id] as string | undefined) ?? m.status;

  const byFilter = filter === 'all' ? unplaced : unplaced.filter((m) => getStatus(m) === filter);
  const filtered = search.trim()
    ? byFilter.filter((m) => m.hostname.toLowerCase().includes(search.toLowerCase()))
    : byFilter;

  // Count per status for tab badges
  const counts = {
    all:     unplaced.length,
    Online:  unplaced.filter((m) => getStatus(m) === 'Online').length,
    Offline: unplaced.filter((m) => getStatus(m) === 'Offline').length,
    Pending: unplaced.filter((m) => getStatus(m) === 'Pending').length,
  };

  // Auto-collapse when all machines are placed
  useEffect(() => {
    if (unplaced.length === 0) setCollapsed(true);
  }, [unplaced.length]);

  const { setNodeRef, isOver } = useDroppable({
    id: 'machine-pool',
    disabled: !manageMode,
  });

  if (collapsed) {
    return (
      <div
        ref={setNodeRef}
        className={`w-8 shrink-0 flex flex-col items-center border-l transition-colors
          ${isOver && manageMode ? 'bg-blue-950/40 border-blue-500/50' : 'bg-[#0d1625] border-slate-700/50'}`}
      >
        <button
          onClick={() => setCollapsed(false)}
          title="Expand unassigned panel"
          className="w-full flex flex-col items-center gap-2 pt-3 pb-2 text-slate-500 hover:text-slate-300 transition-colors"
        >
          <ChevronLeft size={12} />
          {unplaced.length > 0 && (
            <span className="text-[9px] font-mono text-amber-400 [writing-mode:vertical-rl] tracking-wider">
              {unplaced.length}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={`w-56 shrink-0 flex flex-col border-l transition-colors
        ${isOver && manageMode ? 'bg-blue-950/40 border-blue-500/50' : 'bg-[#0d1625] border-slate-700/50'}`}
    >
      <div className="border-b border-slate-700/50">
        {/* Header row */}
        <div className="flex items-center justify-between px-3 py-2">
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Unassigned</p>
          <button
            onClick={() => setCollapsed(true)}
            title="Collapse panel"
            className="text-slate-600 hover:text-slate-400 transition-colors"
          >
            <ChevronRight size={10} />
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center px-2 pb-1.5 gap-0.5">
          {(['all', 'Online', 'Offline', 'Pending'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[9px] transition-colors ${
                filter === f
                  ? 'bg-slate-700/70 text-slate-200'
                  : 'text-slate-500 hover:text-slate-400 hover:bg-slate-800/40'
              }`}
            >
              <span className="capitalize">{f}</span>
              {counts[f] > 0 && (
                <span className={`text-[8px] font-mono ${
                  f === 'Online' ? 'text-emerald-500' : f === 'Offline' ? 'text-slate-500' : f === 'Pending' ? 'text-amber-500' : 'text-slate-500'
                }`}>{counts[f]}</span>
              )}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative px-2 pb-2">
          <Search size={9} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hostname…"
            className="w-full pl-5 pr-2 py-1 text-[10px] bg-slate-800/50 border border-slate-700/40 rounded text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-500 transition-colors"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 && (
          <p className="text-[10px] text-slate-600 text-center py-6">
            {isOver && manageMode ? 'Drop to unassign'
              : search ? 'No matches'
              : filter !== 'all' ? `No ${filter.toLowerCase()} unassigned`
              : 'All machines placed'}
          </p>
        )}
        {filtered.map((m) => (
          <PoolCard key={m.id} machine={m} draggable={manageMode} />
        ))}
      </div>
      {manageMode && (
        <div className={`px-3 py-2 border-t border-slate-700/50 transition-colors ${isOver ? 'bg-blue-900/20' : ''}`}>
          <p className="text-[10px] text-slate-600 text-center">
            {isOver ? 'Drop to unassign machine' : 'Drag to place on canvas'}
          </p>
        </div>
      )}
    </div>
  );
}

function PoolCard({ machine, draggable }: { machine: Machine; draggable: boolean }) {
  const navigate    = useNavigate();
  useMachineSubscription(machine.id);
  const liveMetrics = useMachineStore((s) => s.liveMetrics[machine.id]);
  const liveStatus  = useMachineStore((s) => s.liveStatus[machine.id]);
  const status = (liveStatus ?? machine.status) as MachineStatus;

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: machine.id,
    disabled: !draggable,
    data: { type: 'pool', machine },
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  const isOnline = status === 'Online';
  const statusDot = isOnline ? 'bg-emerald-400 shadow-[0_0_4px_#34d399]' : status === 'Pending' ? 'bg-amber-400' : 'bg-slate-600';
  const cpu = liveMetrics?.cpuPct ?? null;
  const ram = liveMetrics?.ramPct ?? null;
  const disk = liveMetrics?.diskGb ?? null;
  const netUp = liveMetrics?.netUp ?? null;
  const netDown = liveMetrics?.netDown ?? null;
  const cpuColor = cpu == null ? '#475569' : cpu > 80 ? '#f87171' : cpu > 60 ? '#fbbf24' : '#34d399';
  const ramColor = ram == null ? '#475569' : ram > 80 ? '#f87171' : ram > 60 ? '#fbbf24' : '#60a5fa';

  const card = (
    <div
      ref={setNodeRef}
      style={style}
      {...(draggable ? { ...attributes, ...listeners } : {})}
      className={`relative flex items-center gap-2 p-2 rounded-lg border transition-all select-none
        ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}
        ${isDragging ? 'opacity-30 border-blue-500' : 'border-slate-700/50 hover:border-slate-600 bg-slate-800/40 hover:bg-slate-800/70'}`}
    >
      {/* Mini monitor icon */}
      <div className={`shrink-0 w-8 h-7 rounded border flex flex-col overflow-hidden
        ${isOnline ? 'border-emerald-600/40 bg-slate-900' : 'border-slate-700/60 bg-slate-900/60'}`}>
        <div className="flex items-center gap-1 px-1 pt-0.5">
          <span className={`w-1 h-1 rounded-full shrink-0 ${statusDot} ${isOnline ? 'animate-pulse' : ''}`} />
        </div>
        <div className="flex-1 px-1 flex flex-col justify-end pb-0.5 gap-px">
          <div className="h-px bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${cpu ?? 0}%`, backgroundColor: cpuColor }} />
          </div>
          <div className="h-px bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${ram ?? 0}%`, backgroundColor: ramColor }} />
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-mono text-slate-300 truncate leading-tight">{machine.hostname}</p>
        <p className="text-[9px] text-slate-600 truncate">{machine.ipAddress ?? machine.macAddress.slice(0, 8)}</p>
      </div>

      {/* CPU/RAM compact */}
      {liveMetrics && (
        <div className="shrink-0 text-right">
          <p className="text-[8px] font-mono leading-tight" style={{ color: cpuColor }}>{cpu}%</p>
          <p className="text-[8px] font-mono leading-tight" style={{ color: ramColor }}>{ram}%</p>
        </div>
      )}
    </div>
  );

  // No hover card in manage/edit mode or while dragging
  if (draggable || isDragging) return card;

  return (
    <HoverCard openDelay={400} closeDelay={100}>
      <HoverCardTrigger asChild>{card}</HoverCardTrigger>
      <HoverCardContent
        side="left"
        align="start"
        className="w-64 p-0 bg-[#0d1625] border-slate-700/60 shadow-2xl"
      >
        {/* Header */}
        <div className="px-3 py-2.5 border-b border-slate-700/50 flex items-center justify-between gap-2">
          <p className="text-xs font-mono font-semibold text-slate-200 truncate">{machine.hostname}</p>
          <Badge
            variant="outline"
            className={`text-[9px] px-1.5 py-0 h-auto shrink-0 ${
              status === 'Online'  ? 'border-emerald-700/50 text-emerald-400 bg-emerald-900/20' :
              status === 'Pending' ? 'border-amber-700/50 text-amber-400 bg-amber-900/20' :
                                     'border-slate-600/50 text-slate-400 bg-slate-800/40'
            }`}
          >{status}</Badge>
        </div>

        <div className="px-3 py-2.5 space-y-2.5">
          {/* System info */}
          <div className="space-y-1.5">
            <Row label="IP"  value={machine.ipAddress ?? '—'} mono />
            <Row label="MAC" value={machine.macAddress} mono />
            {machine.os  && <Row label="OS"  value={machine.os} />}
            {machine.cpu && <Row label="CPU" value={machine.cpu} />}
            {machine.ramMb != null && (
              <Row label="RAM" value={`${(machine.ramMb / 1024).toFixed(1)} GB`} />
            )}
          </div>

          {/* Live metrics */}
          {liveMetrics && (
            <div className="border-t border-slate-700/50 pt-2.5 space-y-1.5">
              <p className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider">Live</p>
              {cpu != null && <MetricBar label="CPU" pct={cpu} color={cpuColor} />}
              {ram != null && <MetricBar label="RAM" pct={ram} color={ramColor} />}
              {disk != null && <Row label="Disk" value={`${disk.toFixed(1)} GB free`} />}
              {(netUp != null || netDown != null) && (
                <Row label="Net" value={`↑${netUp ?? 0} ↓${netDown ?? 0} Mbps`} mono />
              )}
            </div>
          )}

          {/* Assignment */}
          {machine.assignedEmployeeName && (
            <div className="border-t border-slate-700/50 pt-2.5">
              <Row label="User" value={machine.assignedEmployeeName} />
            </div>
          )}

          {/* Last seen (useful for offline) */}
          {machine.lastSeenAt && status !== 'Online' && (
            <div className="border-t border-slate-700/50 pt-2.5">
              <Row label="Last seen" value={new Date(machine.lastSeenAt).toLocaleString()} />
            </div>
          )}
        </div>

        {/* CTA */}
        <div className="px-3 pb-3 border-t border-slate-700/40 pt-2.5">
          <button
            onClick={() => navigate(`/machines/${machine.id}`)}
            className="w-full px-3 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            View details
          </button>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="text-[9px] text-slate-500 shrink-0 pt-px">{label}</span>
      <span className={`text-[9px] text-slate-300 text-right break-all ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

function MetricBar({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-slate-500 w-6 shrink-0">{label}</span>
      <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="text-[9px] font-mono w-7 text-right shrink-0" style={{ color }}>{pct}%</span>
    </div>
  );
}
