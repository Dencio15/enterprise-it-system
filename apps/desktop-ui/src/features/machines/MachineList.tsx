import { SearchBox, TableCard, TH } from '@/components/ListPage';
import { Pagination, usePages } from '@/components/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, Monitor } from 'lucide-react';
import type { Machine, MachineStatus } from '@enterprise-it/shared';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMachineStore } from '@/store/machineStore';
import { CsvTools } from '@/components/csv/CsvTools';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { BulkActions } from './BulkActions';
import { filterMachines } from './filterMachines';
import { useMachines } from './useMachines';
import { useMachineSubscription } from './useMachineSubscription';

const STATUSES: MachineStatus[] = ['Online', 'Offline', 'Pending'];

const statusClass: Record<MachineStatus, string> = {
  Online:  'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
  Pending: 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  Offline: 'bg-muted text-foreground/70 border-border',
};

export function MachineList() {
  const { data = [], isLoading, isError, error, refetch } = useMachines();
  const liveStatus = useMachineStore((s) => s.liveStatus);

  // Filters live in the URL so Back from a machine returns to the same list
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const status = STATUSES.find((s) => s === params.get('status')) ?? null;
  function setParam(key: string, value: string | null) {
    setParams((prev) => {
      if (value) prev.set(key, value); else prev.delete(key);
      return prev;
    }, { replace: true });
  }

  const machines = data.map((m) => ({ ...m, status: liveStatus[m.id] ?? m.status }));
  const rows = filterMachines(machines, search, status);

  const { canEdit } = usePermissions();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const { rows: shown, pager } = usePages(rows, `${search}|${status}`);
  // What a filter hides does not count. Picks on other pages do, and the bar above the table shows how many
  const selected = rows.filter((m) => picked.has(m.id));
  const toggle = (ids: string[], on: boolean) => setPicked((prev) => {
    const next = new Set(prev);
    for (const id of ids) { if (on) next.add(id); else next.delete(id); }
    return next;
  });

  if (isLoading) return <LoadingState what="PCs" />;
  if (machines.length === 0) {
    return isError ? <ErrorState what="PCs" error={error} onRetry={refetch} />
      : <EmptyState icon={Monitor}>No PCs yet. A PC appears here once its agent connects.</EmptyState>;
  }

  return (
    <div className="space-y-4">
      {isError && <p role="alert" className="text-sm text-red-400">Couldn't refresh machines. This list may be out of date.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={(v) => setParam('q', v)} placeholder="Search name, IP, MAC, OS or employee…" label="Search machines" />
        <div role="group" aria-label="Filter by status" className="flex gap-1">
          {[null, ...STATUSES].map((s) => (
            <Button
              key={s ?? 'All'}
              size="sm"
              variant={s === status ? 'secondary' : 'ghost'}
              aria-pressed={s === status}
              onClick={() => setParam('status', s)}
            >
              {s ?? 'All'}
              <span className="text-foreground/70 tabular-nums">
                {s ? machines.filter((m) => m.status === s).length : machines.length}
              </span>
            </Button>
          ))}
        </div>
        <div className="flex gap-2 ml-auto">
          <CsvTools name="machines" columns={['hostname', 'status', 'ipAddress', 'macAddress', 'os', 'cpu', 'ramMb', 'assignedEmployeeName', 'lastSeenAt']} rows={rows as unknown as Record<string, unknown>[]} />
        </div>
      </div>

      {selected.length > 0 && <BulkActions selected={selected} onDone={() => setPicked(new Set())} />}

      <TableCard tall>
        <Table>
          <TableHeader>
            <TableRow>
              {canEdit && <TableHead className="w-10 pl-4">
                <input type="checkbox" aria-label="Select all PCs on this page" className="accent-blue-500" checked={shown.length > 0 && shown.every((m) => picked.has(m.id))}
                  onChange={(e) => toggle(shown.map((m) => m.id), e.target.checked)} />
              </TableHead>}
              <TableHead className={`${TH} w-[20%]`}>Machine</TableHead>
              <TableHead className={`${TH} w-[12%]`}>Status</TableHead>
              <TableHead className={`${TH} w-[15%]`}>CPU</TableHead>
              <TableHead className={`${TH} w-[15%]`}>RAM</TableHead>
              <TableHead className={`${TH} w-[17%]`}>Employee</TableHead>
              <TableHead className={`${TH} w-[17%]`}>Last seen</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No machines match.{' '}
                  <button
                    className="text-blue-400 hover:text-blue-300 underline"
                    onClick={() => setParams((prev) => { prev.delete('q'); prev.delete('status'); return prev; }, { replace: true })}
                  >
                    Clear filters
                  </button>
                </TableCell>
              </TableRow>
            ) : shown.map((m) => <MachineRow key={m.id} machine={m} picked={canEdit ? picked.has(m.id) : undefined} onPick={(on) => toggle([m.id], on)} />)}
          </TableBody>
        </Table>
      </TableCard>
      <Pagination {...pager} />
    </div>
  );
}

function MachineRow({ machine, picked, onPick }: { machine: Machine; picked?: boolean; onPick: (on: boolean) => void }) {
  useMachineSubscription(machine.id);
  const metrics = useMachineStore((s) => s.liveMetrics[machine.id]);
  const online = machine.status === 'Online';

  return (
    // The link's ::after covers the row, so the whole row is clickable and still a real link
    <TableRow className="relative">
      {picked !== undefined && <TableCell className="relative z-10 w-10 pl-4">
        <input type="checkbox" aria-label={`Select ${machine.hostname}`} className="accent-blue-500" checked={picked} onChange={(e) => onPick(e.target.checked)} />
      </TableCell>}
      <TableCell className="px-4 py-3">
        <Link
          to={`/machines/${machine.id}`}
          className="font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
        >
          {machine.hostname}
        </Link>
        <div className="text-xs text-muted-foreground">{machine.ipAddress ?? machine.macAddress}</div>
      </TableCell>
      <TableCell className="px-4 py-3">
        <Badge className={cn('rounded-full border h-auto', statusClass[machine.status])}>{machine.status}</Badge>
      </TableCell>
      <Load pct={online ? metrics?.cpuPct : null} />
      <Load pct={online ? metrics?.ramPct : null} />
      <TableCell className="px-4 py-3 text-muted-foreground">{machine.assignedEmployeeName ?? '—'}</TableCell>
      <TableCell className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
        {online ? 'Now' : machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleString() : 'Never'}
      </TableCell>
      <TableCell className="relative z-10 w-10 pr-4">
        <Link to={`/machines?view=plan&find=${machine.id}`} aria-label={`Show ${machine.hostname} on the floor plan`} title="Show on floor plan"
          className="flex items-center justify-center rounded w-7 h-7 text-muted-foreground hover:text-blue-400 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring outline-none">
          <MapPin size={14} />
        </Link>
      </TableCell>
    </TableRow>
  );
}

function Load({ pct }: { pct: number | null | undefined }) {
  return (
    <TableCell className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
      {pct == null ? '—' : (
        <div className="flex items-center gap-2">
          <div className="w-12 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full transition-all', pct > 80 ? 'bg-red-400' : pct > 60 ? 'bg-amber-400' : 'bg-emerald-400')} style={{ width: `${pct}%` }} />
          </div>
          <span className={cn('w-8', pct > 80 && 'text-red-400')}>{pct}%</span>
        </div>
      )}
    </TableCell>
  );
}
