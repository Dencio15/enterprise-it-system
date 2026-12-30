import { LoadingState, ErrorState } from '@/components/PageState';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Settings2, Eye, Trash2, ChevronDown, List, LayoutGrid, Undo2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useMachines } from '@/features/machines/useMachines';
import { MachineList } from '@/features/machines/MachineList';
import { useCanvasLayouts, useCreateCanvas, useCanvasSaver, useDeleteCanvas } from '@/features/canvas/useCanvas';
import { useTasks } from '@/features/tasks/useTasks';
import { CanvasBoard } from '@/features/canvas/CanvasBoard';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePermissions } from '@/lib/permissions';
import { restorePlan } from '@/features/canvas/restorePlan';
import { cn } from '@/lib/utils';
import type { CanvasLayoutDto, CanvasData } from '@enterprise-it/shared';

export function MachinesPage() {
  const { data: machines = [], isLoading: machinesLoading } = useMachines();
  const { data: layouts = [], isLoading: layoutsLoading, isError: layoutsFailed, error: layoutsError, refetch: reloadLayouts } = useCanvasLayouts();
  const { data: allTasksData } = useTasks(1, 100);
  const allTasks = allTasksData?.items ?? [];
  const createCanvas = useCreateCanvas();
  const savePlan = useCanvasSaver();
  const { canEdit } = usePermissions();
  const deleteCanvas = useDeleteCanvas();

  const [selectedLayoutId, setSelectedLayoutId] = useState<string | null>(
    () => localStorage.getItem('canvas:lastLayoutId'),
  );
  const [manageMode, setManageMode] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newDept, setNewDept] = useState('');
  const [newFloor, setNewFloor] = useState('1');
  const [deleteTarget, setDeleteTarget] = useState<CanvasLayoutDto | null>(null);

  const selectedLayout = layouts.find((l) => l.id === selectedLayoutId) ?? layouts[0] ?? null;
  const isLoading = machinesLoading || layoutsLoading;

  const [params, setParams] = useSearchParams();
  const findId = params.get('find');
  const isList = (params.get('view') ?? localStorage.getItem('machines:view')) === 'list';
  function showView(view: 'plan' | 'list') {
    localStorage.setItem('machines:view', view);
    setManageMode(false);
    setParams({ view }, { replace: true });
  }

  async function handleCreate() {
    const floor = parseInt(newFloor, 10);
    if (!newDept.trim() || isNaN(floor)) return;
    const layout = await createCanvas.mutateAsync({ department: newDept.trim(), floor });
    setSelectedLayoutId(layout.id);
    localStorage.setItem('canvas:lastLayoutId', layout.id);
    setNewDept('');
    setNewFloor('1');
    setShowCreate(false);
  }

  // Undo: the plan before each change, for the plan on screen only
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => setHistory([]), [selectedLayout?.id]);

  function handleSave(newData: CanvasData) {
    if (!selectedLayout) return;
    setHistory((h) => [...h.slice(-49), selectedLayout.layoutJson]);
    void savePlan(selectedLayout.id, JSON.stringify(newData));
  }

  function undo() {
    const before = history[history.length - 1];
    if (!before || !selectedLayout) return;
    setHistory((h) => h.slice(0, -1));
    void savePlan(selectedLayout.id, JSON.stringify(restorePlan({ rooms: [], ...JSON.parse(before) }, { rooms: [], ...JSON.parse(selectedLayout.layoutJson) })));
  }
  const undoRef = useRef(undo);
  undoRef.current = undo;
  useEffect(() => {
    if (!manageMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault();
      undoRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [manageMode]);

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    await deleteCanvas.mutateAsync(deleteTarget.id);
    if (selectedLayout?.id === deleteTarget.id) {
      setSelectedLayoutId(null);
      localStorage.removeItem('canvas:lastLayoutId');
    }
  }

  // ── #1 Collect machineIds placed in every layout except the current one ──────
  // Used by CanvasBoard to exclude cross-floor assigned machines from the pool.
  const globalPlacedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const layout of layouts) {
      if (layout.id === selectedLayout?.id) continue;
      try {
        const parsed = JSON.parse(layout.layoutJson) as { rooms?: Array<{ slots?: Array<{ machineId?: string | null }> }> };
        for (const room of parsed.rooms ?? []) {
          for (const slot of room.slots ?? []) {
            const id = slot.machineId?.replace(/^pending(-out)?:/, '') ?? null;
            if (id) ids.add(id);
          }
        }
      } catch { /* skip malformed */ }
    }
    // A PC waiting for a desk on another floor is not in that plan yet, only in its open task
    for (const t of allTasks) {
      if (t.action !== 'assign' || !t.payload || (t.status !== 'Pending' && t.status !== 'Running')) continue;
      try {
        if ((JSON.parse(t.payload) as { layoutId?: string }).layoutId !== selectedLayout?.id) ids.add(t.machineId);
      } catch { /* skip malformed */ }
    }
    return ids;
  }, [layouts, selectedLayout?.id, allTasks]);

  // ── #2 Overlay pending assign tasks onto canvas data ─────────────────────────
  // When the page reloads, in-memory pending state is gone. Re-derive it from
  // actual pending tasks so slots stay locked and show the correct indicator.
  const canvasData: CanvasData = useMemo(() => {
    if (!selectedLayout) return { rooms: [] };
    const base: CanvasData = {
      rooms: [],
      ...(JSON.parse(selectedLayout.layoutJson) as Partial<CanvasData>),
    };

    const pendingTasks = allTasks.filter(
      (t) => (t.action === 'assign' || t.action === 'unassign') && (t.status === 'Pending' || t.status === 'Running'),
    );
    if (pendingTasks.length === 0) return base;

    const slotOverrides: Record<string, string> = {};
    for (const task of pendingTasks) {
      if (!task.payload) continue;
      try {
        const p = JSON.parse(task.payload) as {
          layoutId?: string; slotId?: string; sourceSlotId?: string;
        };
        if (p.layoutId !== selectedLayout.id) continue;
        if (task.action === 'assign') {
          if (p.slotId)       slotOverrides[p.slotId]       = `pending:${task.machineId}`;
          if (p.sourceSlotId) slotOverrides[p.sourceSlotId] = `pending-out:${task.machineId}`;
        } else if (task.action === 'unassign') {
          if (p.slotId) slotOverrides[p.slotId] = `pending-out:${task.machineId}`;
        }
      } catch { /* ignore malformed payload */ }
    }

    if (Object.keys(slotOverrides).length === 0) return base;

    return {
      ...base,
      rooms: base.rooms.map((r) => ({
        ...r,
        slots: r.slots.map((s) =>
          slotOverrides[s.id] ? { ...s, machineId: slotOverrides[s.id] } : s,
        ),
      })),
    };
  // Not the whole layout: a save only changes its time, and new data would reset a drag in progress
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLayout?.id, selectedLayout?.layoutJson, allTasks]);

  // Find a PC: open the plan it is on, then let the board jump to it
  const planOf = (machineId: string) => layouts.find((l) => l.layoutJson.includes(machineId));
  useEffect(() => {
    if (!findId || layouts.length === 0) return;
    const plan = planOf(findId);
    if (plan) { setSelectedLayoutId(plan.id); return; }
    toast.info(`${machines.find((m) => m.id === findId)?.hostname ?? 'This PC'} is not on a floor plan yet.`);
    setParams((p) => { p.delete('find'); return p; }, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findId, layouts.length]);

  function find(text: string) {
    const q = text.trim().toLowerCase();
    if (!q) return;
    const hits = machines.filter((m) => m.hostname.toLowerCase().includes(q) || m.assignedEmployeeName?.toLowerCase().includes(q));
    const hit = hits.find((m) => m.hostname.toLowerCase() === q) ?? hits.find((m) => planOf(m.id)) ?? hits[0];
    if (!hit) { toast.info(`No PC or person matches "${text.trim()}".`); return; }
    setParams({ view: 'plan', find: hit.id }, { replace: true });
  }

  function handleAssignToast(hostname: string, roomName: string, action?: 'assign' | 'unassign') {
    toast.success(
      action === 'unassign'
        ? `Unassign task created for ${hostname} from ${roomName}`
        : `Assign task created for ${hostname} → ${roomName}`,
    );
  }

  if (isLoading && !isList) return <LoadingState what="floor plans" />;
  if (layoutsFailed && layouts.length === 0 && !isList) return <ErrorState what="floor plans" error={layoutsError} onRetry={reloadLayouts} />;

  return (
    <div className="flex flex-col h-full gap-4">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Machines</h1>
            <p className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">{machines.length} machine{machines.length !== 1 ? 's' : ''} registered</p>
          </div>

          <div role="group" aria-label="View" className="flex gap-1 p-0.5 rounded-lg bg-card ring-1 ring-foreground/10">
            <Button size="sm" variant={isList ? 'ghost' : 'secondary'} aria-pressed={!isList} onClick={() => showView('plan')}>
              <LayoutGrid size={13} /> Floor plan
            </Button>
            <Button size="sm" variant={isList ? 'secondary' : 'ghost'} aria-pressed={isList} onClick={() => showView('list')}>
              <List size={13} /> List
            </Button>
          </div>

          {/* ── #2 Floor / layout selector ── */}
          {!isList && layouts.length > 0 && (
            <div className="relative flex items-center">
              <select
                aria-label="Floor layout"
                value={selectedLayout?.id ?? ''}
                onChange={(e) => {
                  setSelectedLayoutId(e.target.value);
                  localStorage.setItem('canvas:lastLayoutId', e.target.value);
                  setManageMode(false);
                }}
                className="appearance-none pl-3 pr-8 py-1.5 text-xs bg-card border rounded-lg text-foreground cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
              >
                {layouts.map((l) => (
                  <option key={l.id} value={l.id}>{l.department} — Floor {l.floor}</option>
                ))}
              </select>
              <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
          )}
        </div>

        {!isList && <div className="flex items-center gap-2">
          {selectedLayout && (
            <form className="relative" onSubmit={(e) => { e.preventDefault(); find(String(new FormData(e.currentTarget).get('find'))); }}>
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input name="find" list="plan-pcs" placeholder="Find PC or person…" aria-label="Find a PC or person on the floor plan" className="h-7 w-44 pl-7 text-xs" />
              <datalist id="plan-pcs">{machines.map((m) => <option key={m.id} value={m.hostname}>{m.assignedEmployeeName}</option>)}</datalist>
            </form>
          )}
          {canEdit && selectedLayout && (
            <>
              {manageMode && (
                <Button size="sm" variant="outline" onClick={undo} disabled={history.length === 0} title="Undo (Ctrl+Z)">
                  <Undo2 size={13} /> Undo
                </Button>
              )}
              <Button
                size="sm"
                variant={manageMode ? 'default' : 'outline'}
                onClick={() => setManageMode((v) => !v)}
                className={cn(manageMode && 'bg-blue-600 hover:bg-blue-500 text-white')}
              >
                {manageMode ? <Settings2 size={13} /> : <Eye size={13} />}
                {manageMode ? 'Managing' : 'Manage'}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-900/20"
                onClick={() => setDeleteTarget(selectedLayout)}
                title="Delete current layout"
              >
                <Trash2 size={13} />
              </Button>
            </>
          )}
          {canEdit && <Button variant="outline" size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} /> New Layout
          </Button>}
        </div>}
      </div>

      {/* ── List, canvas or empty state ── */}
      {isList ? <MachineList /> : layouts.length === 0 && !showCreate ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-3 text-muted-foreground">
          <p className="text-sm">No floor plans yet.</p>
          {canEdit && <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={() => setShowCreate(true)}>
            <Plus size={13} /> Create first layout
          </Button>}
        </div>
      ) : selectedLayout ? (
        <CanvasBoard
          key={selectedLayout.id}
          layoutId={selectedLayout.id}
          data={canvasData}
          machines={machines}
          manageMode={manageMode}
          onSave={handleSave}
          onAssigned={handleAssignToast}
          globalPlacedIds={globalPlacedIds}
          findMachineId={findId}
        />
      ) : null}

      {/* ── Create layout dialog ── */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) { setShowCreate(false); setNewDept(''); setNewFloor('1'); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Floor Layout</DialogTitle>
            <DialogDescription>Create a floor plan for a department.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="machines-department" className="text-xs">Department</Label>
              <Input id="machines-department"
                autoFocus
                className="text-xs"
                placeholder="e.g. Engineering"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="machines-floor" className="text-xs">Floor</Label>
              <Input id="machines-floor"
                className="text-xs"
                type="number"
                min={1}
                value={newFloor}
                onChange={(e) => setNewFloor(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setShowCreate(false); setNewDept(''); setNewFloor('1'); }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleCreate}
              disabled={!newDept.trim() || createCanvas.isPending}
              className="bg-blue-600 hover:bg-blue-500 text-white"
            >
              {createCanvas.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={`Delete the plan "${deleteTarget?.department}, floor ${deleteTarget?.floor}"?`} action="Delete plan" onConfirm={handleDeleteConfirm}>
        All its walls, desks and items are deleted. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}
