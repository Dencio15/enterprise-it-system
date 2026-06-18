import { useState, useMemo } from 'react';
import {
  Package, Plus, Pencil, Trash2, RefreshCw, Search, ChevronUp, ChevronDown,
} from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem } from '@enterprise-it/shared';
import {
  useInventory, useCreateInventory, useUpdateInventory, useDeleteInventory,
  type InventoryBody,
} from '@/features/inventory/useInventory';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployees } from '@/features/employees/useEmployees';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUSES = ['Available', 'In Use', 'Under Repair', 'Retired', 'Lost'];
const CONDITIONS = ['New', 'Good', 'Fair', 'Poor'];

const STATUS_COLORS: Record<string, string> = {
  available:    'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
  'in use':     'bg-blue-900/30 text-blue-400 border-blue-700/30',
  'under repair': 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  retired:      'bg-slate-900/30 text-slate-400 border-slate-700/30',
  lost:         'bg-red-900/30 text-red-400 border-red-700/30',
};

// ─── Form state ───────────────────────────────────────────────────────────────

interface FormState {
  name: string; type: string; serialNumber: string;
  status: string; condition: string; vendor: string;
  purchasePrice: string; purchaseDate: string; warrantyExpiresAt: string; notes: string;
  assignTarget: 'none' | 'machine' | 'employee';
  assignedMachineId: string; assignedEmployeeId: string;
}

const empty: FormState = {
  name: '', type: '', serialNumber: '',
  status: '', condition: '', vendor: '',
  purchasePrice: '', purchaseDate: '', warrantyExpiresAt: '', notes: '',
  assignTarget: 'none', assignedMachineId: '', assignedEmployeeId: '',
};

function itemToForm(item: InventoryItem): FormState {
  return {
    name: item.name, type: item.type ?? '', serialNumber: item.serialNumber ?? '',
    status: item.status ?? '', condition: item.condition ?? '', vendor: item.vendor ?? '',
    purchasePrice: item.purchasePrice != null ? String(item.purchasePrice) : '',
    purchaseDate: item.purchaseDate?.split('T')[0] ?? '',
    warrantyExpiresAt: item.warrantyExpiresAt?.split('T')[0] ?? '',
    notes: item.notes ?? '',
    assignTarget: item.assignedMachineId ? 'machine' : item.assignedEmployeeId ? 'employee' : 'none',
    assignedMachineId: item.assignedMachineId ?? '',
    assignedEmployeeId: item.assignedEmployeeId ?? '',
  };
}

type SortCol = 'name' | 'type' | 'serialNumber';

// ─── Page ─────────────────────────────────────────────────────────────────────

export function InventoryPage() {
  const { data: items, isLoading, isError, refetch } = useInventory();
  const { data: machines = [] } = useMachines();
  const { data: employees = [] } = useEmployees();
  const create = useCreateInventory();
  const update = useUpdateInventory();
  const remove = useDeleteInventory();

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
      (item.status ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toLowerCase();
      const bv = (b[sortCol] ?? '').toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [items, search, sortCol, sortAsc]);

  function openCreate() { setForm(empty); setFormError(''); setModal({ open: true, editing: null }); }
  function openEdit(item: InventoryItem) {
    setForm(itemToForm(item)); setFormError(''); setModal({ open: true, editing: item });
  }
  function closeModal() { setModal({ open: false, editing: null }); }

  function buildPayload(): InventoryBody {
    return {
      name: form.name.trim(),
      type: form.type.trim() || null,
      serialNumber: form.serialNumber.trim() || null,
      status: form.status || null,
      condition: form.condition || null,
      vendor: form.vendor.trim() || null,
      purchasePrice: form.purchasePrice ? parseFloat(form.purchasePrice) : null,
      purchaseDate: form.purchaseDate || null,
      warrantyExpiresAt: form.warrantyExpiresAt || null,
      notes: form.notes.trim() || null,
      assignedMachineId: form.assignTarget === 'machine' ? form.assignedMachineId || null : null,
      assignedEmployeeId: form.assignTarget === 'employee' ? form.assignedEmployeeId || null : null,
    };
  }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    try {
      const payload = buildPayload();
      if (modal.editing) {
        await update.mutateAsync({ id: modal.editing.id, ...payload });
        toast.success(`"${payload.name}" updated`);
      } else {
        await create.mutateAsync(payload);
        toast.success(`"${payload.name}" added to inventory`);
      }
      closeModal();
    } catch {
      setFormError('Save failed. Please try again.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget.id);
      toast.success(`"${deleteTarget.name}" removed from inventory`);
    } catch {
      toast.error('Failed to delete item.');
    } finally {
      setDeleteTarget(null);
    }
  }

  const busy = create.isPending || update.isPending;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Inventory</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{filtered.length} / {items?.length ?? 0} items</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw size={12} /> Refresh</Button>
          <Button size="sm" onClick={openCreate}><Plus size={12} /> Add Item</Button>
        </div>
      </div>

      {(items?.length ?? 0) > 0 && (
        <div className="relative mb-4 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by name, type, status…" className="pl-8 text-xs" />
        </div>
      )}

      {isLoading && <div className="flex items-center justify-center py-20 text-muted-foreground"><RefreshCw size={18} className="animate-spin mr-2" /> Loading…</div>}
      {isError && <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground"><Package size={32} className="opacity-40" /><p className="text-sm">Failed to load inventory.</p></div>}
      {!isLoading && !isError && (items?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
          <Package size={32} className="opacity-40" />
          <p className="text-sm">No inventory items yet.</p>
          <Button variant="link" size="sm" onClick={openCreate} className="text-xs h-auto p-0">Add the first one</Button>
        </div>
      )}

      {!isLoading && !isError && (items?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <SortTh label="Name"          col="name"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Type"          col="type"         active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Serial Number" col="serialNumber" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Assigned</TableHead>
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">No matches for "{search}"</TableCell>
                </TableRow>
              ) : filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="px-4 py-3 text-foreground font-medium">
                    {item.name}
                    {item.vendor && <div className="text-xs text-muted-foreground">{item.vendor}</div>}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{item.type ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground font-mono text-xs">{item.serialNumber ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3">
                    {item.status ? (
                      <span className={cn('text-xs px-2 py-0.5 rounded-full border', STATUS_COLORS[item.status.toLowerCase()] ?? 'bg-muted text-muted-foreground border-border')}>
                        {item.status}
                      </span>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {item.assignedMachineId
                      ? <span className="text-xs px-2 py-0.5 bg-blue-900/30 text-blue-400 border border-blue-700/30 rounded-full">Machine</span>
                      : item.assignedEmployeeId
                        ? <span className="text-xs px-2 py-0.5 bg-emerald-900/30 text-emerald-400 border border-emerald-700/30 rounded-full">Employee</span>
                        : <span className="text-xs text-muted-foreground">Unassigned</span>}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => openEdit(item)}>
                        <Pencil size={13} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-500/10" onClick={() => setDeleteTarget(item)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit modal */}
      <Dialog open={modal.open} onOpenChange={(open) => { if (!open) closeModal(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{modal.editing ? 'Edit Item' : 'Add Item'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {/* Core fields */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Name *</Label>
                <Input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Dell Monitor" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Type</Label>
                <Input value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} placeholder="e.g. Monitor" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Serial Number</Label>
                <Input value={form.serialNumber} onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))} placeholder="SN-12345" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Vendor</Label>
                <Input value={form.vendor} onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))} placeholder="e.g. Dell Inc." />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Condition</Label>
                <Select value={form.condition} onValueChange={(v) => setForm((f) => ({ ...f, condition: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>{CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs mb-1 block">Purchase Price</Label>
                <Input type="number" value={form.purchasePrice} onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))} placeholder="0.00" />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Purchase Date</Label>
                <Input type="date" value={form.purchaseDate} onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Warranty Expires</Label>
                <Input type="date" value={form.warrantyExpiresAt} onChange={(e) => setForm((f) => ({ ...f, warrantyExpiresAt: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label className="text-xs mb-1 block">Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" />
            </div>

            {/* Assignment */}
            <div className="border-t border-border pt-3">
              <Label className="text-xs mb-1 block">Assign To</Label>
              <Select value={form.assignTarget} onValueChange={(v) => setForm((f) => ({ ...f, assignTarget: v as FormState['assignTarget'], assignedMachineId: '', assignedEmployeeId: '' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  <SelectItem value="machine">Machine</SelectItem>
                  <SelectItem value="employee">Employee</SelectItem>
                </SelectContent>
              </Select>
              {form.assignTarget === 'machine' && (
                <div className="mt-2">
                  <Select value={form.assignedMachineId} onValueChange={(v) => setForm((f) => ({ ...f, assignedMachineId: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select machine…" /></SelectTrigger>
                    <SelectContent>
                      {machines.map((m) => <SelectItem key={m.id} value={m.id}>{m.hostname}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {form.assignTarget === 'employee' && (
                <div className="mt-2">
                  <Select value={form.assignedEmployeeId} onValueChange={(v) => setForm((f) => ({ ...f, assignedEmployeeId: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select employee…" /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {formError && <p className="text-xs text-red-400">{formError}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Delete Item</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            Remove <span className="font-semibold text-foreground">{deleteTarget?.name}</span>? This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button size="sm" variant="destructive" onClick={handleDelete} disabled={remove.isPending}>
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead onClick={() => onSort(col)} className="cursor-pointer select-none px-4 py-3 text-xs uppercase tracking-wider">
      <span className="flex items-center gap-1">
        {label}
        <span className="text-muted-foreground/40">
          {isActive ? (asc ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <ChevronUp size={11} className="opacity-20" />}
        </span>
      </span>
    </TableHead>
  );
}
