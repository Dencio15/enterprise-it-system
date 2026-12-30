import { Link } from 'react-router-dom';
import { Dropdown } from '@/components/Dropdown';
import { ITEM_TYPES } from '@/features/inventory/kit';
import { PageHeader, SearchBox, TableCard, TH, useOpenFromLink } from '@/components/ListPage';
import { Pagination, usePages } from '@/components/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { ConfirmDialog, useDiscardGuard } from '@/components/ConfirmDialog';
import { useState, useMemo } from 'react';
import { Package, Plus, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem } from '@enterprise-it/shared';
import {
  useInventory,
  useCreateInventory,
  useUpdateInventory,
  useDeleteInventory,
  useAssignInventory, useMoveInventory,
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
  const move = useMoveInventory();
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

  const { rows, pager } = usePages(filtered, `${search}|${sortCol}|${sortAsc}`);

  useOpenFromLink(() => { if (canEdit) openCreate(); });

  function openCreate() { setForm(empty); setFormError(''); setModal({ open: true, editing: null }); }
  function openEdit(item: InventoryItem) { setForm({ name: item.name, type: item.type ?? '', serialNumber: item.serialNumber ?? '', machineId: item.assignedMachineId ?? '' }); setFormError(''); setModal({ open: true, editing: item }); }
  function closeModal() { setModal({ open: false, editing: null }); }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    let moving = false;
    const payload = { name: form.name.trim(), type: form.type.trim() || null, serialNumber: form.serialNumber.trim() || null };
    try {
      if (modal.editing) {
        await update.mutateAsync({ id: modal.editing.id, ...payload });
        if (form.machineId !== (modal.editing.assignedMachineId ?? '')) {
          await move.mutateAsync({ id: modal.editing.id, machineId: form.machineId || null });
          moving = true;
        }
        toast.success(`"${payload.name}" updated`);
      } else {
        const item = await create.mutateAsync(payload);
        if (form.machineId) {
          // It exists now: if the next step fails, saving again must not add it twice
          setModal({ open: true, editing: item });
          await move.mutateAsync({ id: item.id, machineId: form.machineId });
          moving = true;
        }
        toast.success(`"${payload.name}" added to inventory`);
      }
      if (moving) toast.info('A task was created to move it. The PC changes once that task is complete.');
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

  const busy = create.isPending || update.isPending || assign.isPending || move.isPending;

  return (
    <div>
      <PageHeader title="Inventory" description="Monitors, headsets and other items, and the PC each one is on">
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
          {canEdit && <Button size="sm" onClick={openCreate}>
            <Plus size={12} /> Add item
          </Button>}
      </PageHeader>

      {/* Search */}
      {(items?.length ?? 0) > 0 && (
        <div className="mb-4"><SearchBox value={search} onChange={setSearch} placeholder="Filter by name, type, serial…" label="Filter inventory" /></div>
      )}

      {isLoading && <LoadingState what="inventory" />}
      {isError && <ErrorState what="inventory" error={error} onRetry={refetch} />}
      {!isLoading && !isError && (items?.length ?? 0) === 0 && (
        <EmptyState icon={Package} action={canEdit && <Button size="sm" variant="outline" onClick={openCreate}><Plus size={13} /> Add the first one</Button>}>
          No inventory items yet.
        </EmptyState>
      )}
      {!isLoading && !isError && (items?.length ?? 0) > 0 && (
        <>
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <SortTh width="w-[28%]" label="Name" col="name"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh width="w-[16%]" label="Type" col="type"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh width="w-[20%]" label="Serial number" col="serialNumber" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className={`${TH} w-[20%]`}>PC</TableHead>
                <TableHead className={`${TH} w-[16%] text-right`}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No matches for "{search}"
                  </TableCell>
                </TableRow>
              ) : rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="px-4 py-3 text-foreground font-medium">{item.name}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{item.type ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">{item.serialNumber ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3">
                    {item.assignedMachineId
                      ? <Link to={`/machines/${item.assignedMachineId}`} className="text-xs px-2 py-0.5 bg-emerald-900/30 text-emerald-400 border border-emerald-700/30 rounded-full hover:bg-emerald-900/60">{pcName.get(item.assignedMachineId) ?? 'Assigned'}</Link>
                      : <span className="text-xs text-muted-foreground">Unassigned</span>
                    }
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    {canEdit && <div className="flex items-center justify-end gap-1">
                      <Button variant="outline" size="xs" aria-label={`Edit ${item.name}`} onClick={() => openEdit(item)}>Edit</Button>
                      <Button variant="ghost" size="xs" className="text-red-400 hover:text-red-300" aria-label={`Delete ${item.name}`} onClick={() => setDeleteTarget(item)}>Delete</Button>
                    </div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
        <Pagination {...pager} />
        </>
      )}

      {/* Add / Edit modal */}
      <Dialog open={modal.open} onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{modal.editing ? 'Edit item' : 'Add item'}</DialogTitle>
          </DialogHeader>
          <form id="inventory-form" className="space-y-3 py-2" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
            <div className="mb-3">
              <Label htmlFor="inventory-name" className="text-xs mb-1 block">Name *</Label>
              <Input id="inventory-name" autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Dell Monitor" />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-type" className="text-xs mb-1 block">Type</Label>
              <Dropdown id="inventory-type" value={form.type} onChange={(type) => setForm((f) => ({ ...f, type }))}
                options={[['', 'None'], ...[...new Set([...ITEM_TYPES, ...(form.type ? [form.type] : [])])].map((t) => [t, t] as const)]} />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-serial-number" className="text-xs mb-1 block">Serial number</Label>
              <Input id="inventory-serial-number" value={form.serialNumber} onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))} placeholder="e.g. SN-12345" />
            </div>
            <div className="mb-3">
              <Label htmlFor="inventory-pc" className="text-xs mb-1 block">Used with PC</Label>
              <Dropdown id="inventory-pc" value={form.machineId} onChange={(machineId) => setForm((f) => ({ ...f, machineId }))} options={[['', 'None'], ...machines.map((m) => [m.id, m.hostname] as const)]} />
              <p className="mt-1.5 text-xs text-muted-foreground">Another PC here creates a task. The item moves once that task is complete.</p>
            </div>
            {formError && <p role="alert" className="text-sm text-red-400">{formError}</p>}
          </form>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={requestClose}>Cancel</Button>
            <Button type="submit" form="inventory-form" size="sm" disabled={busy}
             >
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

function SortTh({ width, label, col, active, asc, onSort }: { width: string; label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead
      onClick={() => onSort(col)}
      className={`${width} cursor-pointer select-none px-4 py-3 text-xs uppercase tracking-wider`}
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
