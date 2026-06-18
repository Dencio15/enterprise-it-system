import { useMemo, useState } from 'react';
import {
  Plus, RefreshCw, Settings2, Eye, Trash2, LayoutGrid, AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMachines } from '@/features/machines/useMachines';
import { useCanvasLayouts, useCreateCanvas, useSaveCanvas, useDeleteCanvas } from '@/features/canvas/useCanvas';
import { useTasks } from '@/features/tasks/useTasks';
import { CanvasBoard } from '@/features/canvas/CanvasBoard';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { CanvasLayoutDto, CanvasData } from '@enterprise-it/shared';

export function MachinesPage() {
  const { data: machines = [], isLoading: machinesLoading } = useMachines();
  const { data: layouts = [], isLoading: layoutsLoading } = useCanvasLayouts();
  const { data: allTasksData } = useTasks(1, 100);
  const allTasks = allTasksData?.items ?? [];
  const createCanvas = useCreateCanvas();
  const saveCanvas = useSaveCanvas();
  const deleteCanvas = useDeleteCanvas();

  const [selectedLayoutId, setSelectedLayoutId] = useState<string | null>(
    () => localStorage.getItem('canvas:lastLayoutId'),
  );
  const [manageMode, setManageMode] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newDept, setNewDept] = useState('');
  const [newFloor, setNewFloor] = useState('1');
  const [newDeptError, setNewDeptError] = useState('');
  const [newFloorError, setNewFloorError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CanvasLayoutDto | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const selectedLayout = layouts.find((l) => l.id === selectedLayoutId) ?? layouts[0] ?? null;
  const isLoading = machinesLoading || layoutsLoading;

  // ── Collect machineIds placed in every layout except the current one ──────────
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
    return ids;
  }, [layouts, selectedLayout?.id]);

  // ── Overlay pending tasks onto canvas data; surface JSON parse errors ─────────
  const { canvasData, jsonError } = useMemo<{ canvasData: CanvasData; jsonError: boolean }>(() => {
    if (!selectedLayout) return { canvasData: { rooms: [] }, jsonError: false };
    let base: CanvasData;
    try {
      base = { rooms: [], ...(JSON.parse(selectedLayout.layoutJson) as Partial<CanvasData>) };
    } catch {
      return { canvasData: { rooms: [] }, jsonError: true };
    }

    const pendingTasks = allTasks.filter(
      (t) => (t.action === 'assign' || t.action === 'unassign') && (t.status === 'Pending' || t.status === 'Running'),
    );
    if (pendingTasks.length === 0) return { canvasData: base, jsonError: false };

    const slotOverrides: Record<string, string> = {};
    for (const task of pendingTasks) {
      if (!task.payload) continue;
      try {
        const p = JSON.parse(task.payload) as { layoutId?: string; slotId?: string; sourceSlotId?: string };
        if (p.layoutId !== selectedLayout.id) continue;
        if (task.action === 'assign') {
          if (p.slotId)       slotOverrides[p.slotId]       = `pending:${task.machineId}`;
          if (p.sourceSlotId) slotOverrides[p.sourceSlotId] = `pending-out:${task.machineId}`;
        } else if (task.action === 'unassign') {
          if (p.slotId) slotOverrides[p.slotId] = `pending-out:${task.machineId}`;
        }
      } catch { /* ignore malformed payload */ }
    }

    if (Object.keys(slotOverrides).length === 0) return { canvasData: base, jsonError: false };
    return {
      canvasData: {
        ...base,
        rooms: base.rooms.map((r) => ({
          ...r,
          slots: r.slots.map((s) => slotOverrides[s.id] ? { ...s, machineId: slotOverrides[s.id] } : s),
        })),
      },
      jsonError: false,
    };
  }, [selectedLayout, allTasks]);

  // ── Status counts ─────────────────────────────────────────────────────────────
  const statusCounts = useMemo(() => {
    const online  = machines.filter((m) => m.status === 'Online').length;
    const offline = machines.filter((m) => m.status === 'Offline').length;
    const pending = machines.filter((m) => m.status === 'Pending').length;

    const assignedIds = new Set(globalPlacedIds);
    for (const room of canvasData.rooms ?? []) {
      for (const slot of room.slots ?? []) {
        const id = slot.machineId?.replace(/^pending(-out)?:/, '') ?? null;
        if (id) assignedIds.add(id);
      }
    }
    const assigned   = machines.filter((m) => assignedIds.has(m.id)).length;
    const unassigned = machines.length - assigned;
    const pendingTasks = allTasks.filter(
      (t) => (t.action === 'assign' || t.action === 'unassign') && (t.status === 'Pending' || t.status === 'Running'),
    ).length;

    return { online, offline, pending, assigned, unassigned, pendingTasks };
  }, [machines, globalPlacedIds, canvasData, allTasks]);

  // ── Handlers ──────────────────────────────────────────────────────────────────
  function selectLayout(id: string) {
    setSelectedLayoutId(id);
    localStorage.setItem('canvas:lastLayoutId', id);
    setManageMode(false);
  }

  async function handleCreate() {
    let valid = true;
    if (!newDept.trim()) { setNewDeptError('Department is required.'); valid = false; }
    const floor = parseInt(newFloor, 10);
    if (isNaN(floor) || floor < 1) { setNewFloorError('Enter a valid floor number.'); valid = false; }
    if (!valid) return;
    const layout = await createCanvas.mutateAsync({ department: newDept.trim(), floor });
    selectLayout(layout.id);
    setNewDept(''); setNewFloor('1');
    setShowCreate(false);
  }

  function handleSave(newData: CanvasData) {
    if (!selectedLayout) return;
    saveCanvas.mutate({ id: selectedLayout.id, layoutJson: JSON.stringify(newData), clientUpdatedAt: selectedLayout.updatedAt });
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteError('');
    try {
      await deleteCanvas.mutateAsync(deleteTarget.id);
      if (selectedLayout?.id === deleteTarget.id) {
        setSelectedLayoutId(null);
        localStorage.removeItem('canvas:lastLayoutId');
      }
      setDeleteTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed.';
      try { setDeleteError((JSON.parse(msg) as { error?: string }).error ?? msg); }
      catch { setDeleteError(msg); }
    }
  }

  function handleAssignToast(hostname: string, roomName: string, action?: 'assign' | 'unassign') {
    toast.success(
      action === 'unassign'
        ? `Unassign task created for ${hostname} from ${roomName}`
        : `Assign task created for ${hostname} → ${roomName}`,
    );
  }

  function closeCreate() {
    setShowCreate(false); setNewDept(''); setNewFloor('1');
    setNewDeptError(''); setNewFloorError('');
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col flex-1 min-h-0 gap-3">

      {/* ── Operations Toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Left: title + context */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold text-foreground leading-tight">Floor Plan</h1>
              {selectedLayout && (
                <span className="text-xs text-muted-foreground hidden sm:block truncate">
                  {selectedLayout.department} — Floor {selectedLayout.floor}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">{machines.length} machine{machines.length !== 1 ? 's' : ''} registered</p>
          </div>

          {/* Layout selector (shadcn Select) */}
          {layouts.length > 0 && (
            <Select
              value={selectedLayout?.id ?? ''}
              onValueChange={selectLayout}
            >
              <SelectTrigger className="h-8 text-xs w-48 shrink-0">
                <SelectValue placeholder="Select layout…" />
              </SelectTrigger>
              <SelectContent>
                {layouts.map((l) => (
                  <SelectItem key={l.id} value={l.id} className="text-xs">
                    {l.department} — Floor {l.floor}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex-1" />

        {/* Right: segmented mode + actions */}
        <div className="flex items-center gap-2 shrink-0">
          {selectedLayout && (
            <>
              {/* Segmented View / Manage control */}
              <div className="flex items-center bg-muted rounded-lg p-0.5">
                <button
                  onClick={() => setManageMode(false)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-all',
                    !manageMode
                      ? 'bg-background shadow-sm text-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Eye size={12} /> View
                </button>
                <button
                  onClick={() => setManageMode(true)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-all',
                    manageMode
                      ? 'bg-background shadow-sm text-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Settings2 size={12} /> Manage
                </button>
              </div>

              {/* Delete layout — separated from workflow actions */}
              <div className="w-px h-5 bg-border mx-1" />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-red-400 hover:bg-red-900/20"
                title="Delete current layout"
                onClick={() => { setDeleteError(''); setDeleteTarget(selectedLayout); }}
              >
                <Trash2 size={13} />
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setShowCreate(true)}>
            <Plus size={12} /> New Layout
          </Button>
        </div>
      </div>

      {/* ── Status Summary Strip ───────────────────────────────────────────────── */}
      {machines.length > 0 && (
        <div className="flex items-center gap-4 px-3 py-2 bg-muted/30 border border-border rounded-lg text-xs shrink-0 flex-wrap">
          <Chip label="Total" value={machines.length} />
          <div className="w-px h-3.5 bg-border" />
          <Chip label="Online"  value={statusCounts.online}  color="emerald" />
          <Chip label="Offline" value={statusCounts.offline} color="red" />
          <Chip label="Pending" value={statusCounts.pending} color="amber" />
          <div className="w-px h-3.5 bg-border" />
          <Chip label="Assigned"   value={statusCounts.assigned} />
          <Chip label="Unassigned" value={statusCounts.unassigned} color={statusCounts.unassigned > 0 ? 'slate' : undefined} />
          {statusCounts.pendingTasks > 0 && (
            <div className="ml-auto flex items-center gap-1.5 text-amber-400">
              <RefreshCw size={10} className="animate-spin" />
              <span>{statusCounts.pendingTasks} task{statusCounts.pendingTasks !== 1 ? 's' : ''} pending</span>
            </div>
          )}
        </div>
      )}

      {/* ── Canvas area ────────────────────────────────────────────────────────── */}
      {layouts.length === 0 ? (
        /* Empty: no layouts */
        <div className="flex flex-col items-center justify-center flex-1 gap-4 text-center px-4">
          <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
            <LayoutGrid size={22} className="text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">No floor plans yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              Create a layout for each department or floor to visualise and manage machine placement.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} /> Create First Layout
          </Button>
        </div>
      ) : !selectedLayout ? (
        /* No layout selected */
        <div className="flex flex-col items-center justify-center flex-1 gap-3 text-center">
          <p className="text-sm text-muted-foreground">Select a layout from the toolbar to view the floor plan.</p>
        </div>
      ) : jsonError ? (
        /* Malformed JSON */
        <div className="flex flex-col items-center justify-center flex-1 gap-3 text-center px-4">
          <div className="w-10 h-10 rounded-xl bg-red-900/20 flex items-center justify-center">
            <AlertTriangle size={18} className="text-red-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Layout data is corrupted</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              The saved layout JSON for <span className="font-medium text-foreground">{selectedLayout.department} — Floor {selectedLayout.floor}</span> could not be parsed.
              You can delete and recreate this layout.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => handleSave({ rooms: [] })}>
              Reset Layout
            </Button>
            <Button size="sm" variant="destructive" onClick={() => { setDeleteError(''); setDeleteTarget(selectedLayout); }}>
              <Trash2 size={12} /> Delete Layout
            </Button>
          </div>
        </div>
      ) : (
        /* Canvas workspace */
        <div className="flex flex-col flex-1 border border-border rounded-xl bg-card overflow-hidden min-h-0">
          {/* Layout meta bar */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-border shrink-0 bg-muted/20">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{selectedLayout.department}</span>
              <span className="text-border">·</span>
              <span>Floor {selectedLayout.floor}</span>
              <span className="text-border">·</span>
              <span>Last saved {new Date(selectedLayout.updatedAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</span>
            </div>
            {saveCanvas.isPending && (
              <div className="flex items-center gap-1.5 text-xs text-amber-400">
                <RefreshCw size={10} className="animate-spin" /> Saving…
              </div>
            )}
          </div>

          {/* Manage mode warning */}
          {manageMode && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-900/15 border-b border-amber-700/25 text-[11px] text-amber-400 shrink-0">
              <Settings2 size={11} />
              Manage mode — layout edits are saved immediately and affect this floor plan for all users.
            </div>
          )}

          {/* Canvas */}
          <div className="flex flex-1 min-h-0 overflow-hidden">
            <CanvasBoard
              key={selectedLayout.id}
              layoutId={selectedLayout.id}
              data={canvasData}
              machines={machines}
              manageMode={manageMode}
              onSave={handleSave}
              onAssigned={handleAssignToast}
              globalPlacedIds={globalPlacedIds}
            />
          </div>
        </div>
      )}

      {/* ── Create layout dialog ──────────────────────────────────────────────── */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) closeCreate(); }}>
        <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>New Floor Layout</DialogTitle>
            <DialogDescription>Create a floor plan for a department or area.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3 py-1">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Department *</Label>
              <Input
                autoFocus
                className="text-xs"
                placeholder="e.g. Engineering"
                value={newDept}
                onChange={(e) => { setNewDept(e.target.value); if (newDeptError) setNewDeptError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
                aria-invalid={!!newDeptError}
              />
              {newDeptError && <p className="text-[11px] text-destructive">{newDeptError}</p>}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Floor *</Label>
              <Input
                className="text-xs"
                type="number"
                min={1}
                value={newFloor}
                onChange={(e) => { setNewFloor(e.target.value); if (newFloorError) setNewFloorError(''); }}
                aria-invalid={!!newFloorError}
              />
              {newFloorError && <p className="text-[11px] text-destructive">{newFloorError}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={closeCreate}>Cancel</Button>
            <Button size="sm" onClick={handleCreate} disabled={createCanvas.isPending}>
              {createCanvas.isPending ? <><RefreshCw size={11} className="animate-spin" /> Creating…</> : 'Create Layout'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete layout dialog ──────────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteError(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Floor Layout</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{' '}
              <span className="font-medium text-foreground">
                {deleteTarget?.department} — Floor {deleteTarget?.floor}
              </span>{' '}
              and all its room and slot data. Machines will remain registered but unplaced.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-700/40 bg-red-900/20 px-3 py-2 text-xs text-red-400">
              <AlertTriangle size={13} className="shrink-0 mt-0.5" />
              <span>{deleteError}</span>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setDeleteTarget(null); setDeleteError(''); }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteCanvas.isPending}
              className="bg-red-600 hover:bg-red-500 focus:ring-red-600"
            >
              {deleteCanvas.isPending ? 'Deleting…' : 'Delete Layout'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const COLOR_MAP: Record<string, string> = {
  emerald: 'text-emerald-400',
  red:     'text-red-400',
  amber:   'text-amber-400',
  slate:   'text-slate-400',
};

function Chip({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn('font-semibold tabular-nums', color ? COLOR_MAP[color] : 'text-foreground')}>
        {value}
      </span>
    </span>
  );
}
