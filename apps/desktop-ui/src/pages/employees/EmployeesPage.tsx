import { useState, useMemo } from 'react';
import { Users, Plus, Pencil, Trash2, RefreshCw, X, Search, ChevronUp, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import {
  useEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
  type CreateEmployeeBody,
} from '@/features/employees/useEmployees';

// ─── Wizard state ─────────────────────────────────────────────────────────────

interface WizardState {
  // Step 1 — Personal Info
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  status: string;
  // Step 2 — Position & Compensation
  position: string;
  department: string;
  salaryType: string;
  salaryRate: string;
  commissionRate: string;
  // Step 3 — Employment Details
  hireDate: string;
  terminationDate: string;
  notes: string;
  isActive: boolean;
}

const emptyWizard: WizardState = {
  firstName: '', lastName: '', email: '', role: 'employee', status: 'active',
  position: '', department: '', salaryType: '', salaryRate: '', commissionRate: '',
  hireDate: '', terminationDate: '', notes: '', isActive: true,
};

function employeeToWizard(e: Employee): WizardState {
  return {
    firstName: e.firstName,
    lastName: e.lastName,
    email: e.email,
    role: e.role || 'employee',
    status: e.status || 'active',
    position: e.position ?? '',
    department: e.department ?? '',
    salaryType: e.salaryType ?? '',
    salaryRate: e.salaryRate?.toString() ?? '',
    commissionRate: e.commissionRate?.toString() ?? '',
    hireDate: e.hireDate ? e.hireDate.split('T')[0] : '',
    terminationDate: e.terminationDate ? e.terminationDate.split('T')[0] : '',
    notes: e.notes ?? '',
    isActive: e.isActive,
  };
}

const STEPS = ['Personal Info', 'Position & Compensation', 'Employment Details'] as const;
type Step = 0 | 1 | 2;

type SortCol = 'name' | 'department' | 'email' | 'status';

// ─── Page ─────────────────────────────────────────────────────────────────────

export function EmployeesPage() {
  const { data: employees, isLoading, isError, refetch } = useEmployees();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const remove = useDeleteEmployee();

  const [wizardOpen, setWizardOpen]     = useState(false);
  const [editing, setEditing]           = useState<Employee | null>(null);
  const [wizardStep, setWizardStep]     = useState<Step>(0);
  const [form, setForm]                 = useState<WizardState>(emptyWizard);
  const [stepError, setStepError]       = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [search, setSearch]             = useState('');
  const [sortCol, setSortCol]           = useState<SortCol>('name');
  const [sortAsc, setSortAsc]           = useState(true);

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
      (e.email ?? '').toLowerCase().includes(q) ||
      (e.status ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (sortCol === 'name' ? a.name : (a[sortCol as keyof Employee] ?? '')).toString().toLowerCase();
      const bv = (sortCol === 'name' ? b.name : (b[sortCol as keyof Employee] ?? '')).toString().toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [employees, search, sortCol, sortAsc]);

  function openCreate() {
    setEditing(null);
    setForm(emptyWizard);
    setStepError('');
    setWizardStep(0);
    setWizardOpen(true);
  }

  function openEdit(e: Employee) {
    setEditing(e);
    setForm(employeeToWizard(e));
    setStepError('');
    setWizardStep(0);
    setWizardOpen(true);
  }

  function closeWizard() {
    setWizardOpen(false);
    setEditing(null);
  }

  function set(patch: Partial<WizardState>) {
    setForm((f) => ({ ...f, ...patch }));
    setStepError('');
  }

  function validateStep(step: Step): string {
    if (step === 0) {
      if (!form.firstName.trim()) return 'First name is required.';
      if (!form.lastName.trim()) return 'Last name is required.';
      if (!form.email.trim()) return 'Email is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address.';
    }
    return '';
  }

  function handleNext() {
    const err = validateStep(wizardStep);
    if (err) { setStepError(err); return; }
    setStepError('');
    setWizardStep((s) => (s + 1) as Step);
  }

  async function handleFinish() {
    const err = validateStep(wizardStep);
    if (err) { setStepError(err); return; }

    const payload: CreateEmployeeBody = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      role: form.role || null,
      status: form.status || null,
      position: form.position.trim() || null,
      department: form.department.trim() || null,
      salaryType: form.salaryType || null,
      salaryRate: form.salaryRate ? parseFloat(form.salaryRate) : null,
      commissionRate: form.commissionRate ? parseFloat(form.commissionRate) : null,
      hireDate: form.hireDate || null,
      terminationDate: form.terminationDate || null,
      notes: form.notes.trim() || null,
    };

    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...payload, isActive: form.isActive });
        toast.success(`Employee "${form.firstName} ${form.lastName}" updated`);
      } else {
        await create.mutateAsync(payload);
        toast.success(`Employee "${form.firstName} ${form.lastName}" added`);
      }
      closeWizard();
    } catch {
      setStepError('Save failed. Please try again.');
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
                <SortTh label="Status"     col="status"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">No matches for "{search}"</td></tr>
              ) : filtered.map((e) => (
                <tr key={e.id} className="border-b border-slate-700/30 last:border-0 hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="text-slate-200 font-medium">{e.name}</div>
                    {e.position && <div className="text-xs text-slate-500">{e.position}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{e.department ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-400">{e.email}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={e.status} isActive={e.isActive} />
                  </td>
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

      {/* Wizard modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-surface-raised border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg mx-4">
            {/* Wizard header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-700/50">
              <h2 className="text-sm font-semibold text-slate-100">{editing ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={closeWizard} className="text-slate-500 hover:text-slate-300 transition-colors"><X size={16} /></button>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-0 px-5 py-3 border-b border-slate-700/30">
              {STEPS.map((label, i) => (
                <div key={i} className="flex items-center">
                  <div className={`flex items-center gap-1.5 text-xs ${i === wizardStep ? 'text-blue-400 font-medium' : i < wizardStep ? 'text-emerald-400' : 'text-slate-600'}`}>
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${i === wizardStep ? 'border-blue-500 bg-blue-500/20 text-blue-400' : i < wizardStep ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-slate-700 text-slate-600'}`}>
                      {i < wizardStep ? '✓' : i + 1}
                    </div>
                    <span className="hidden sm:block">{label}</span>
                  </div>
                  {i < STEPS.length - 1 && <ChevronRight size={12} className="text-slate-700 mx-2" />}
                </div>
              ))}
            </div>

            {/* Step content */}
            <div className="px-5 py-4 space-y-3 max-h-[55vh] overflow-y-auto">
              {wizardStep === 0 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="First Name *">
                      <input autoFocus value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} className="input-base text-xs" placeholder="First" />
                    </Field>
                    <Field label="Last Name *">
                      <input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} className="input-base text-xs" placeholder="Last" />
                    </Field>
                  </div>
                  <Field label="Email *">
                    <input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className="input-base text-xs" placeholder="user@company.com" />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Role">
                      <select value={form.role} onChange={(e) => set({ role: e.target.value })} className="input-base text-xs">
                        <option value="employee">Employee</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Admin</option>
                        <option value="contractor">Contractor</option>
                      </select>
                    </Field>
                    <Field label="Status">
                      <select value={form.status} onChange={(e) => set({ status: e.target.value })} className="input-base text-xs">
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </Field>
                  </div>
                </>
              )}

              {wizardStep === 1 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Position">
                      <input value={form.position} onChange={(e) => set({ position: e.target.value })} className="input-base text-xs" placeholder="e.g. Senior Engineer" />
                    </Field>
                    <Field label="Department">
                      <input value={form.department} onChange={(e) => set({ department: e.target.value })} className="input-base text-xs" placeholder="e.g. IT" />
                    </Field>
                  </div>
                  <Field label="Salary Type">
                    <select value={form.salaryType} onChange={(e) => set({ salaryType: e.target.value })} className="input-base text-xs">
                      <option value="">— None —</option>
                      <option value="hourly">Hourly</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="semi_monthly">Semi-Monthly</option>
                      <option value="monthly">Monthly</option>
                      <option value="annual">Annual</option>
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Salary Rate">
                      <input type="number" min="0" step="0.01" value={form.salaryRate} onChange={(e) => set({ salaryRate: e.target.value })} className="input-base text-xs" placeholder="0.00" />
                    </Field>
                    <Field label="Commission Rate (%)">
                      <input type="number" min="0" max="100" step="0.01" value={form.commissionRate} onChange={(e) => set({ commissionRate: e.target.value })} className="input-base text-xs" placeholder="0.00" />
                    </Field>
                  </div>
                </>
              )}

              {wizardStep === 2 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Hire Date">
                      <input type="date" value={form.hireDate} onChange={(e) => set({ hireDate: e.target.value })} className="input-base text-xs" />
                    </Field>
                    <Field label="Termination Date">
                      <input type="date" value={form.terminationDate} onChange={(e) => set({ terminationDate: e.target.value })} className="input-base text-xs" />
                    </Field>
                  </div>
                  <Field label="Notes">
                    <textarea
                      rows={3}
                      value={form.notes}
                      onChange={(e) => set({ notes: e.target.value })}
                      className="input-base text-xs resize-none"
                      placeholder="Additional notes…"
                    />
                  </Field>
                  {editing && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        id="isActive"
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => set({ isActive: e.target.checked })}
                        className="accent-blue-500"
                      />
                      <label htmlFor="isActive" className="text-xs text-slate-400 cursor-pointer">Active employee</label>
                    </div>
                  )}
                </>
              )}

              {stepError && <p className="text-xs text-red-400 mt-1">{stepError}</p>}
            </div>

            {/* Wizard footer */}
            <div className="flex items-center justify-between px-5 py-4 border-t border-slate-700/50">
              <button
                onClick={() => { setStepError(''); setWizardStep((s) => (s - 1) as Step); }}
                disabled={wizardStep === 0}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 border border-slate-700 rounded-lg transition-colors disabled:opacity-30"
              >
                ← Back
              </button>
              <div className="flex gap-2">
                <button onClick={closeWizard} className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">Cancel</button>
                {wizardStep < 2 ? (
                  <button
                    onClick={handleNext}
                    className="px-4 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center gap-1"
                  >
                    Next <ChevronRight size={12} />
                  </button>
                ) : (
                  <button
                    onClick={handleFinish}
                    disabled={busy}
                    className="px-4 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {busy ? 'Saving…' : editing ? 'Update' : 'Add Employee'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-surface-raised border border-slate-700 rounded-xl shadow-2xl w-full max-w-sm mx-4 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-100">Delete Employee</h2>
              <button onClick={() => setDeleteTarget(null)} className="text-slate-500 hover:text-slate-300 transition-colors"><X size={16} /></button>
            </div>
            <p className="text-sm text-slate-300">Remove <span className="font-semibold text-slate-100">{deleteTarget.name}</span>? This cannot be undone.</p>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">Cancel</button>
              <button onClick={handleDelete} disabled={remove.isPending} className="px-4 py-2 text-xs text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors disabled:opacity-50">
                {remove.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      {children}
    </div>
  );
}

function StatusBadge({ status, isActive }: { status: string; isActive: boolean }) {
  if (!isActive) return <span className="text-xs px-2 py-0.5 rounded-full bg-red-900/30 text-red-400 border border-red-700/30">Inactive</span>;
  const colors: Record<string, string> = {
    active: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
    inactive: 'bg-red-900/30 text-red-400 border-red-700/30',
    suspended: 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  };
  const cls = colors[status.toLowerCase()] ?? 'bg-slate-700/30 text-slate-400 border-slate-600/30';
  return <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${cls}`}>{status}</span>;
}
