import { useState, useMemo } from 'react';
import { Users, Plus, Pencil, Trash2, RefreshCw, Search, ChevronUp, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import {
  useEmployees, useCreateEmployee, useUpdateEmployee, useDeleteEmployee,
} from '@/features/employees/useEmployees';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface FormState { name: string; department: string; email: string; }
const empty: FormState = { name: '', department: '', email: '' };
type SortCol = 'name' | 'department' | 'email';

export function EmployeesPage() {
  const { data: employees, isLoading, isError, refetch, isFetching } = useEmployees();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const remove = useDeleteEmployee();

  const [modal, setModal] = useState<{ open: boolean; editing: Employee | null }>({ open: false, editing: null });
  const [form, setForm] = useState<FormState>(empty);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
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
    const base = (employees ?? []).filter((e) =>
      !q || e.name.toLowerCase().includes(q) ||
      (e.department ?? '').toLowerCase().includes(q) ||
      (e.email ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toLowerCase();
      const bv = (b[sortCol] ?? '').toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [employees, search, sortCol, sortAsc]);

  function openCreate() { setForm(empty); setFormError(''); setModal({ open: true, editing: null }); }
  function openEdit(e: Employee) {
    setForm({ name: e.name, department: e.department ?? '', email: e.email ?? '' });
    setFormError('');
    setModal({ open: true, editing: e });
  }
  function closeModal() { setModal({ open: false, editing: null }); }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    const payload = {
      name: form.name.trim(),
      department: form.department.trim() || null,
      email: form.email.trim() || null,
    };
    try {
      if (modal.editing) {
        await update.mutateAsync({ id: modal.editing.id, ...payload });
        toast.success(`Employee "${payload.name}" updated`);
      } else {
        await create.mutateAsync(payload);
        toast.success(`Employee "${payload.name}" added`);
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
      toast.success(`Employee "${deleteTarget.name}" removed`);
    } catch {
      toast.error('Failed to delete employee.');
    } finally {
      setDeleteTarget(null);
    }
  }

  const busy = create.isPending || update.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Employees</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">
            {filtered.length} / {employees?.length ?? 0} records
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus size={13} />
            Add Employee
          </Button>
        </div>
      </div>

      {/* Search */}
      {(employees?.length ?? 0) > 0 && (
        <div className="relative max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, dept, email…"
            className="pl-8 h-8 text-xs"
          />
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-20 text-[hsl(var(--muted-foreground))]">
          <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
        </div>
      )}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-[hsl(var(--muted-foreground))]">
          <Users size={32} className="opacity-20" />
          <p className="text-sm">Failed to load employees.</p>
        </div>
      )}
      {!isLoading && !isError && (employees?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-[hsl(var(--muted-foreground))]">
          <Users size={32} className="opacity-20" />
          <p className="text-sm">No employees yet.</p>
          <button onClick={openCreate} className="text-xs text-blue-400 hover:text-blue-300 underline">
            Add the first one
          </button>
        </div>
      )}

      {!isLoading && !isError && (employees?.length ?? 0) > 0 && (
        <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30">
                <SortTh label="Name"       col="name"       active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Department" col="department" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Email"      col="email"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <th className="px-4 py-3 text-right text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(var(--border))]/50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-[hsl(var(--muted-foreground))]">
                    No matches for "{search}"
                  </td>
                </tr>
              ) : filtered.map((e) => (
                <tr key={e.id} className="hover:bg-[hsl(var(--accent))]/40 transition-colors">
                  <td className="px-4 py-3 font-medium">{e.name}</td>
                  <td className="px-4 py-3 text-[hsl(var(--muted-foreground))]">{e.department ?? '—'}</td>
                  <td className="px-4 py-3 text-[hsl(var(--muted-foreground))]">{e.email ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => openEdit(e)}>
                        <Pencil size={13} />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-400 hover:text-red-400 hover:bg-red-500/10" onClick={() => setDeleteTarget(e)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit dialog */}
      <Dialog open={modal.open} onOpenChange={(open) => { if (!open) closeModal(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{modal.editing ? 'Edit Employee' : 'Add Employee'}</DialogTitle>
            <DialogDescription>
              {modal.editing ? 'Update employee details.' : 'Add a new employee record.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="emp-name">Name <span className="text-red-400">*</span></Label>
              <Input
                id="emp-name"
                autoFocus
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Full name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-dept">Department</Label>
              <Input
                id="emp-dept"
                value={form.department}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                placeholder="e.g. Engineering"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-email">Email</Label>
              <Input
                id="emp-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="user@company.com"
                onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
              />
            </div>
            {formError && <p className="text-xs text-red-400">{formError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Employee</AlertDialogTitle>
            <AlertDialogDescription>
              Remove <span className="font-semibold text-[hsl(var(--foreground))]">{deleteTarget?.name}</span>? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={remove.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SortTh({ label, col, active, asc, onSort }: {
  label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void;
}) {
  const isActive = col === active;
  return (
    <th
      className="px-4 py-3 text-left text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider cursor-pointer select-none hover:text-[hsl(var(--foreground))] transition-colors"
      onClick={() => onSort(col)}
    >
      <span className="flex items-center gap-1">
        {label}
        {isActive ? (asc ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <ChevronUp size={11} className="opacity-20" />}
      </span>
    </th>
  );
}
