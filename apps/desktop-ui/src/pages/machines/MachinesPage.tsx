import { useMemo, useState } from 'react';
import { Plus, RefreshCw, Settings2, Eye, Trash2, ChevronDown } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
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
  const [deleteTarget, setDeleteTarget] = useState<CanvasLayoutDto | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const selectedLayout = layouts.find((l) => l.id === selectedLayoutId) ?? layouts[0] ?? null;
  const isLoading = machinesLoading || layoutsLoading;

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

  function handleSave(newData: CanvasData) {
    if (!selectedLayout) return;
    saveCanvas.mutate({
      id: selectedLayout.id,
      layoutJson: JSON.stringify(newData),
      clientUpdatedAt: selectedLayout.updatedAt,
    });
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
      try {
        const parsed = JSON.parse(msg);
        setDeleteError(parsed.error ?? msg);
      } catch {
        setDeleteError(msg);
      }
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
    return ids;
  }, [layouts, selectedLayout?.id]);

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
  }, [selectedLayout, allTasks]);

  function handleAssignToast(hostname: string, roomName: string, action?: 'assign' | 'unassign') {
    toast.success(
      action === 'unassign'
        ? `Unassign task created for ${hostname} from ${roomName}`
        : `Assign task created for ${hostname} → ${roomName}`,
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-[hsl(var(--muted-foreground))]">
        <RefreshCw size={18} className="animate-spin mr-2" />
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-semibold">Floor Plan</h1>
            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{machines.length} machines registered</p>
          </div>

          {/* ── #2 Floor / layout selector ── */}
          {layouts.length > 0 && (
            <div className="relative flex items-center">
              <select
                value={selectedLayout?.id ?? ''}
                onChange={(e) => {
                  setSelectedLayoutId(e.target.value);
                  localStorage.setItem('canvas:lastLayoutId', e.target.value);
                  setManageMode(false);
                }}
                className="appearance-none pl-3 pr-8 py-1.5 text-xs bg-[hsl(var(--popover))] border border-[hsl(var(--border))] text-[hsl(var(--foreground))] rounded-[var(--radius)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]/30 focus:border-[hsl(var(--ring))] hover:border-[hsl(var(--muted-foreground))]/50 transition-colors"
              >
                {layouts.map((l) => (
                  <option key={l.id} value={l.id}>{l.department} — Floor {l.floor}</option>
                ))}
              </select>
              <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] pointer-events-none" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {selectedLayout && (
            <>
              <Button
                variant={manageMode ? 'default' : 'outline'}
                size="sm"
                onClick={() => setManageMode((v) => !v)}
              >
                {manageMode ? <Settings2 size={13} /> : <Eye size={13} />}
                {manageMode ? 'Managing' : 'Manage'}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-[hsl(var(--muted-foreground))]/60 hover:text-red-400 hover:bg-red-500/10"
                onClick={() => { setDeleteError(''); setDeleteTarget(selectedLayout); }}
              >
                <Trash2 size={13} />
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} />
            New Layout
          </Button>
        </div>
      </div>

      {/* ── Canvas or empty state ── */}
      {layouts.length === 0 && !showCreate ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-3 text-[hsl(var(--muted-foreground))]">
          <p className="text-sm">No floor plans yet.</p>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus size={13} />
            Create first layout
          </Button>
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
              <Label htmlFor="new-dept" className="text-xs">Department</Label>
              <Input
                id="new-dept"
                autoFocus
                placeholder="e.g. Engineering"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-floor" className="text-xs">Floor</Label>
              <Input
                id="new-floor"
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
            >
              {createCanvas.isPending ? 'Creating…' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete layout AlertDialog ── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) { setDeleteTarget(null); setDeleteError(''); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Layout</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <span className="text-[hsl(var(--foreground))] font-medium">
                {deleteTarget?.department} — Floor {deleteTarget?.floor}
              </span>
              ? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p className="text-xs text-red-400 px-1">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setDeleteTarget(null); setDeleteError(''); }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteCanvas.isPending}
              className="bg-red-600 hover:bg-red-500 focus:ring-red-600"
            >
              {deleteCanvas.isPending ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
