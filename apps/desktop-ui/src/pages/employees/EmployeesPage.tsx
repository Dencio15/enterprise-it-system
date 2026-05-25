import { useState, useMemo } from 'react';
import { Users, Plus, Pencil, Trash2, RefreshCw, X, Search, ChevronUp, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import {
  useEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
} from '@/features/employees/useEmployees';

interface FormState { name: string; department: string; email: string; }
const empty: FormState = { name: '', department: '', email: '' };
type SortCol = 'name' | 'department' | 'email';

export function EmployeesPage() {
  const { data: employees, isLoading, isError, refetch } = useEmployees();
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
      !q ||
      e.name.toLowerCase().includes(q) ||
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
  function openEdit(e: Employee) { setForm({ name: e.name, department: e.department ?? '', email: e.email ?? '' }); setFormError(''); setModal({ open: true, editing: e }); }
  function closeModal() { setModal({ open: false, editing: null }); }

  async function handleSubmit() {
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    setFormError('');
    const payload = { name: form.name.trim(), department: form.department.trim() || null, email: form.email.trim() || null };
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
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Employees</h1>
          <p className="text-sm text-slate-500 mt-0.5">{filtered.length} / {employees?.length ?? 0} records</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-surface-raised border border-slate-700/50 hover:border-slate-600 rounded-lg transition-colors">
            <RefreshCw size={12} /> Refresh
          </button>
          <button onClick={openCreate} className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-200 bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors">
            <Plus size={12} /> Add Employee
          </button>
        </div>
      </div>

      {/* Search */}
      {(employees?.length ?? 0) > 0 && (
        <div className="relative mb-4 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, dept, email…"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-surface-raised border border-slate-700/50 rounded-lg text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-500 transition-colors"
          />
        </div>
      )}

      {isLoading && <div className="flex items-center justify-center py-20 text-slate-500"><RefreshCw size={18} className="animate-spin mr-2" /> Loading…</div>}
      {isError   && <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500"><Users size={32} className="text-slate-700" /><p className="text-sm">Failed to load employees.</p></div>}
      {!isLoading && !isError && (employees?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500">
          <Users size={32} className="text-slate-700" />
          <p className="text-sm">No employees yet.</p>
          <button onClick={openCreate} className="text-xs text-blue-400 hover:text-blue-300 underline">Add the first one</button>
        </div>
      )}

      {!isLoading && !isError && (employees?.length ?? 0) > 0 && (
        <div className="bg-surface-raised border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50 text-left text-xs text-slate-500 uppercase tracking-wider">
                <SortTh label="Name"       col="name"       active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Department" col="department" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Email"      col="email"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">No matches for "{search}"</td></tr>
              ) : filtered.map((e) => (
                <tr key={e.id} className="border-b border-slate-700/30 last:border-0 hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3 text-slate-200 font-medium">{e.name}</td>
                  <td className="px-4 py-3 text-slate-400">{e.department ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-400">{e.email ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openEdit(e)} className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-slate-700/50 rounded transition-colors"><Pencil size={13} /></button>
                      <button onClick={() => setDeleteTarget(e)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal.open && (
        <Modal title={modal.editing ? 'Edit Employee' : 'Add Employee'} onClose={closeModal}>
          <Field label="Name *">
            <input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input-base" placeholder="Full name" />
          </Field>
          <Field label="Department">
            <input value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} className="input-base" placeholder="e.g. Engineering" />
          </Field>
          <Field label="Email">
            <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="input-base" placeholder="user@company.com" type="email" />
          </Field>
          {formError && <p className="text-xs text-red-400 mt-1">{formError}</p>}
          <div className="flex justify-end gap-2 mt-5">
            <button onClick={closeModal} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">Cancel</button>
            <button onClick={handleSubmit} disabled={busy} className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-50">
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Delete Employee" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm text-slate-300">Remove <span className="font-semibold text-slate-100">{deleteTarget.name}</span>? This cannot be undone.</p>
          <div className="flex justify-end gap-2 mt-5">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">Cancel</button>
            <button onClick={handleDelete} disabled={remove.isPending} className="px-4 py-2 text-xs text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors disabled:opacity-50">
              {remove.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <th className="px-4 py-3 cursor-pointer select-none hover:text-slate-300 transition-colors" onClick={() => onSort(col)}>
      <span className="flex items-center gap-1">
        {label}
        <span className="text-slate-600">
          {isActive ? (asc ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <ChevronUp size={11} className="opacity-20" />}
        </span>
      </span>
    </th>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-surface-raised border border-slate-700 rounded-xl shadow-2xl w-full max-w-md mx-4 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );
}
