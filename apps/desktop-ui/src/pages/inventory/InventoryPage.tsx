import { useState, useMemo } from 'react';
import { Package, Plus, Pencil, Trash2, RefreshCw, Search, ChevronUp, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem } from '@enterprise-it/shared';
import {
  useInventory,
  useCreateInventory,
  useUpdateInventory,
  useDeleteInventory,
} from '@/features/inventory/useInventory';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

interface FormState { name: string; type: string; serialNumber: string; }
const empty: FormState = { name: '', type: '', serialNumber: '' };
type SortCol = 'name' | 'type' | 'serialNumber';

export function InventoryPage() {
  const { data: items, isLoading, isError, refetch } = useInventory();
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
      (item.serialNumber ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toLowerCase();
      const bv = (b[sortCol] ?? '').toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [items, search, sortCol, sortAsc]);

  function openCreate() { setForm(empty); setFormError(''); setModal({ open: true, editing: null }); }
  function openEdit(item: InventoryItem) { setForm({ name: item.name, type: item.type ?? '', serialNumber: item.serialNumber ?? '' }); setFormError(''); setModal({ open: true, editing: item }); }
  function closeModal() { setModal({ open: false, editing: null }); }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    const payload = { name: form.name.trim(), type: form.type.trim() || null, serialNumber: form.serialNumber.trim() || null };
    try {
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
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw size={12} /> Refresh
          </Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={openCreate}>
            <Plus size={12} /> Add Item
          </Button>
        </div>
      </div>

      {/* Search */}
      {(items?.length ?? 0) > 0 && (
        <div className="relative mb-4 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, type, serial…"
            className="pl-8 text-xs"
          />
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
        </div>
      )}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
          <Package size={32} className="text-muted-foreground/40" />
          <p className="text-sm">Failed to load inventory.</p>
        </div>
      )}
      {!isLoading && !isError && (items?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
          <Package size={32} className="text-muted-foreground/40" />
          <p className="text-sm">No inventory items yet.</p>
          <button onClick={openCreate} className="text-xs text-blue-400 hover:text-blue-300 underline">Add the first one</button>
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
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Assigned</TableHead>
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
                      ? <span className="text-xs px-2 py-0.5 bg-emerald-900/40 text-emerald-400 border border-emerald-700/40 rounded-full">Assigned</span>
                      : <span className="text-xs text-muted-foreground">Unassigned</span>
                    }
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                        onClick={() => openEdit(item)}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                        onClick={() => setDeleteTarget(item)}
                      >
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{modal.editing ? 'Edit Item' : 'Add Item'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="mb-3">
              <Label className="text-xs mb-1 block">Name *</Label>
              <Input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Dell Monitor" />
            </div>
            <div className="mb-3">
              <Label className="text-xs mb-1 block">Type</Label>
              <Input value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} placeholder="e.g. Monitor, Keyboard, Mouse" />
            </div>
            <div className="mb-3">
              <Label className="text-xs mb-1 block">Serial Number</Label>
              <Input value={form.serialNumber} onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))} placeholder="e.g. SN-12345" />
            </div>
            {formError && <p className="text-xs text-red-400">{formError}</p>}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={busy}
              className="bg-blue-600 hover:bg-blue-500 text-white">
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-muted-foreground">
              Remove <span className="font-semibold text-foreground">{deleteTarget?.name}</span>? This cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button size="sm" className="bg-red-600 hover:bg-red-500 text-white"
              onClick={handleDelete} disabled={remove.isPending}>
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
