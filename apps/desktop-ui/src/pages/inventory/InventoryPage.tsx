import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { ConfirmDialog, useDiscardGuard } from '@/components/ConfirmDialog';
import { useState, useMemo } from 'react';
import { Package, Plus, Pencil, Trash2, RefreshCw, Search, ChevronUp, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem } from '@enterprise-it/shared';
import {
  useInventory,
  useCreateInventory,
  useUpdateInventory,
  useDeleteInventory,
  useAssignInventory,
} from '@/features/inventory/useInventory';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { CsvTools } from '@/components/csv/CsvTools';
import { useMachines } from '@/features/machines/useMachines';
import { usePermissions } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

interface FormState { name: string; type: string; serialNumber: string; machineId: string; }
const empty: FormState = { name: '', type: '', serialNumber: '', machineId: '' };
const CSV_COLUMNS = ['name', 'type', 'serialNumber', 'pc'];
type SortCol = 'name' | 'type' | 'serialNumber';

export function InventoryPage() {
  const { data: items, isLoading, isLoadingError: isError, error, refetch } = useInventory();
  const create = useCreateInventory();
  const update = useUpdateInventory();
  const remove = useDeleteInventory();
  const assign = useAssignInventory();
  const { data: machines = [] } = useMachines();
  const { canEdit } = usePermissions();
  const pcName = useMemo(() => new Map(machines.map((m) => [m.id, m.hostname])), [machines]);

  const [modal, setModal] = useState<{ open: boolean; editing: InventoryItem | null }>({ open: false, editing: null });
  const [form, setForm] = useState<FormState>(empty);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<SortCol>('name');
  const [sortAsc, setSortAsc] = useState(true);

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc((v) => !v);
    else { setSortCol(col); setSortAsc(true); }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const base = (items ?? []).filter((item) =>
      !q ||
      item.name.toLowerCase().includes(q) ||
      (item.type ?? '').toLowerCase().includes(q) ||
      (item.serialNumber ?? '').toLowerCase().includes(q) ||
      (pcName.get(item.assignedMachineId ?? '') ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toLowerCase();
      const bv = (b[sortCol] ?? '').toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [items, search, sortCol, sortAsc, pcName]);

  function openCreate() { setForm(empty); setFormError(''); setModal({ open: true, editing: null }); }
  function openEdit(item: InventoryItem) { setForm({ name: item.name, type: item.type ?? '', serialNumber: item.serialNumber ?? '', machineId: item.assignedMachineId ?? '' }); setFormError(''); setModal({ open: true, editing: item }); }
  function closeModal() { setModal({ open: false, editing: null }); }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    const payload = { name: form.name.trim(), type: form.type.trim() || null, serialNumber: form.serialNumber.trim() || null };
    try {
      if (modal.editing) {
        await update.mutateAsync({ id: modal.editing.id, ...payload });
        if (form.machineId !== (modal.editing.assignedMachineId ?? '')) await assign.mutateAsync({ id: modal.editing.id, machineId: form.machineId || null });
        toast.success(`"${payload.name}" updated`);
      } else {
        const item = await create.mutateAsync(payload);
        if (form.machineId) await assign.mutateAsync({ id: item.id, machineId: form.machineId });
        toast.success(`"${payload.name}" added to inventory`);
      }
      closeModal();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Save failed. Please try again.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await remove.mutateAsync(deleteTarget.id);
    toast.success(`"${deleteTarget.name}" deleted`);
  }

  const { requestClose, discardDialog } = useDiscardGuard(() => {
    const e = modal.editing;
    const start: FormState = e ? { name: e.name, type: e.type ?? '', serialNumber: e.serialNumber ?? '', machineId: e.assignedMachineId ?? '' } : empty;
    return JSON.stringify(form) !== JSON.stringify(start);
  }, closeModal);

  const busy = create.isPending || update.isPending || assign.isPending;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Inventory</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{isLoading || isError ? '\u00A0' : <>{filtered.length} / {items?.length ?? 0} items</>}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw size={12} /> Refresh
          </Button>
          <CsvTools
            name="inventory" columns={CSV_COLUMNS} rows={filtered.map((i) => ({ ...i, pc: pcName.get(i.assignedMachineId ?? '') }))}
            importRow={canEdit ? async (r) => {
              const pc = r.pc && machines.find((m) => m.hostname.toLowerCase() === r.pc.toLowerCase());
              if (r.pc && !pc) throw new Error(`There is no PC called "${r.pc}"`);
              const item = await create.mutateAsync({ name: r.name, type: r.type || null, serialNumber: r.serialNumber || null });
              if (pc) await assign.mutateAsync({ id: item.id, machineId: pc.id });
            } : undefined}
          />
          {canEdit && <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={openCreate}>
            <Plus size={12} /> Add Item
          </Button>}
        </div>
      </div>

      {/* Search */}
      {(items?.length ?? 0) > 0 && (
        <div className="relative mb-4 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, type, serial…" aria-label="Filter inventory"
            className="pl-8 text-xs"
          />
        </div>
      )}

      {isLoading && <LoadingState what="inventory" />}
      {isError && <ErrorState what="inventory" error={error} onRetry={refetch} />}
      {!isLoading && !isError && (items?.length ?? 0) === 0 && (
        <EmptyState icon={Package} action={canEdit && <Button size="sm" variant="outline" onClick={openCreate}><Plus size={13} /> Add the first one</Button>}>
          No inventory items yet.
        </EmptyState>
      )}
      {!isLoading && !isError && (items?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <SortTh label="Name"          col="name"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Type"          col="type"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Serial Number" col="serialNumber" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">PC</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No matches for "{search}"
                  </TableCell>
                </TableRow>
              ) : filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="px-4 py-3 text-foreground font-medium">{item.name}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{item.type ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">{item.serialNumber ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3">
                    {item.assignedMachineId
                      ? <span className="text-xs px-2 py-0.5 bg-emerald-900/40 text-emerald-400 border border-emerald-700/40 rounded-full">{pcName.get(item.assignedMachineId) ?? 'Assigned'}</span>
                      : <span className="text-xs text-muted-foreground">Unassigned</span>
                    }
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    {canEdit && <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => openEdit(item)}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit modal */}
      <Dialog open={modal.open} onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{modal.editing ? 'Edit Item' : 'Add Item'}</DialogTitle>
          </DialogHeader>
          <form id="inventory-form" className="space-y-3 py-2" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
            <div className="mb-3">
              <Label htmlFor="inventory-name" className="text-xs mb-1 block">Name *</Label>
              <Input id="inventory-name" autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Dell Monitor" />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-type" className="text-xs mb-1 block">Type</Label>
              <Input id="inventory-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} placeholder="e.g. Monitor, Keyboard, Mouse" />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-serial-number" className="text-xs mb-1 block">Serial Number</Label>
              <Input id="inventory-serial-number" value={form.serialNumber} onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))} placeholder="e.g. SN-12345" />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-pc" className="text-xs mb-1 block">Used with PC</Label>
              <select id="inventory-pc" value={form.machineId} onChange={(e) => setForm((f) => ({ ...f, machineId: e.target.value }))} className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">— None —</option>
                {machines.map((m) => <option key={m.id} value={m.id}>{m.hostname}</option>)}
              </select>
            </div>
            {formError && <p role="alert" className="text-sm text-red-400">{formError}</p>}
          </form>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={requestClose}>Cancel</Button>
            <Button type="submit" form="inventory-form" size="sm" disabled={busy}
              className="bg-blue-600 hover:bg-blue-500 text-white">
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {discardDialog}
      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} action="Delete" onConfirm={handleDelete}>
        This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead
      onClick={() => onSort(col)}
      className="cursor-pointer select-none px-4 py-3 text-xs uppercase tracking-wider"
    >
      <span className="flex items-center gap-1">
        {label}
        <span className="text-muted-foreground/40">
          {isActive ? (asc ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <ChevronUp size={11} className="opacity-20" />}
        </span>
      </span>
    </TableHead>
  );
}
