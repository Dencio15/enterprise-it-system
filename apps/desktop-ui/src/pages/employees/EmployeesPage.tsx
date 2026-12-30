import { LoadingState, ErrorState, EmptyState } from '@/components/PageState';
import { ConfirmDialog, useDiscardGuard } from '@/components/ConfirmDialog';
import { useState, useMemo } from 'react';
import { Users, Plus, Pencil, Trash2, RefreshCw, Search, ChevronUp, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import {
  useEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
  type CreateEmployeeBody,
} from '@/features/employees/useEmployees';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { CsvTools } from '@/components/csv/CsvTools';
import { usePermissions } from '@/lib/permissions';
import { cn } from '@/lib/utils';

const CSV_COLUMNS = ['firstName', 'lastName', 'email', 'position', 'department', 'role', 'status', 'hireDate', 'notes'];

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
  const { data: employees, isLoading, isLoadingError: isError, error, refetch, isFetching } = useEmployees();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const remove = useDeleteEmployee();
  const { isAdmin, canEdit } = usePermissions();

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
      // The server ignores pay from anyone but an admin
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
    } catch (e) {
      setStepError(e instanceof Error ? e.message : 'Save failed. Please try again.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await remove.mutateAsync(deleteTarget.id);
    toast.success(`Employee "${deleteTarget.name}" deleted`);
  }

  const { requestClose, discardDialog } = useDiscardGuard(
    () => JSON.stringify(form) !== JSON.stringify(editing ? employeeToWizard(editing) : emptyWizard), closeWizard);

  const busy = create.isPending || update.isPending;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Employees</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{isLoading || isError ? '\u00A0' : <>{filtered.length} / {employees?.length ?? 0} records</>}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
          <CsvTools
            name="employees" columns={CSV_COLUMNS} rows={filtered as unknown as Record<string, unknown>[]}
            importRow={canEdit ? (r) => create.mutateAsync({
              firstName: r.firstName, lastName: r.lastName, email: r.email, position: r.position || null, department: r.department || null,
              role: r.role || null, status: r.status || null, hireDate: r.hireDate || null, notes: r.notes || null,
            }) : undefined}
          />
          {canEdit && <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white" onClick={openCreate}>
            <Plus size={13} /> Add Employee
          </Button>}
        </div>
      </div>

      {/* Search */}
      {(employees?.length ?? 0) > 0 && (
        <div className="relative mb-4 max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employees…" aria-label="Search employees"
            className="pl-8 text-xs"
          />
        </div>
      )}

      {isLoading && <LoadingState what="employees" />}
      {isError && <ErrorState what="employees" error={error} onRetry={refetch} />}
      {!isLoading && !isError && (employees?.length ?? 0) === 0 && (
        <EmptyState icon={Users} action={canEdit && <Button size="sm" variant="outline" onClick={openCreate}><Plus size={13} /> Add the first one</Button>}>
          No employees yet.
        </EmptyState>
      )}

      {/* Table */}
      {!isLoading && !isError && (employees?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow className="border-b border text-left text-xs text-muted-foreground uppercase tracking-wider">
                <SortTh label="Name"       col="name"       active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Department" col="department" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Email"      col="email"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Status"     col="status"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className="px-4 py-3 text-right text-xs uppercase tracking-wider">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No matches for "{search}"
                  </TableCell>
                </TableRow>
              ) : filtered.map((e) => (
                <TableRow key={e.id} className="border-b border last:border-0 hover:bg-muted transition-colors">
                  <TableCell className="px-4 py-3">
                    <div className="text-foreground font-medium">{e.name}</div>
                    {e.position && <div className="text-xs text-muted-foreground">{e.position}</div>}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{e.department ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{e.email}</TableCell>
                  <TableCell className="px-4 py-3">
                    <StatusBadge status={e.status} isActive={e.isActive} />
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    {canEdit && <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-blue-400 hover:bg-blue-900/20"
                        aria-label={`Edit ${e.name}`}
                        onClick={() => openEdit(e)}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-red-400 hover:bg-red-900/20"
                        aria-label={`Delete ${e.name}`}
                        onClick={() => setDeleteTarget(e)}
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

      {/* Wizard modal */}
      <Dialog open={wizardOpen} onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Employee' : 'Add Employee'}</DialogTitle>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center gap-0 border-b border pb-3">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center">
                <div className={`flex items-center gap-1.5 text-xs ${i === wizardStep ? 'text-blue-400 font-medium' : i < wizardStep ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${i === wizardStep ? 'border-blue-500 bg-blue-500/20 text-blue-400' : i < wizardStep ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border text-muted-foreground'}`}>
                    {i < wizardStep ? '✓' : i + 1}
                  </div>
                  <span className="hidden sm:block">{label}</span>
                </div>
                {i < STEPS.length - 1 && <ChevronRight size={12} className="text-muted-foreground/40 mx-2" />}
              </div>
            ))}
          </div>

          {/* Step content */}
          <div className="space-y-3 max-h-[55vh] overflow-y-auto py-2">
            {wizardStep === 0 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-first-name" className="text-xs mb-1">First Name *</Label>
                    <Input id="employees-first-name" autoFocus value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="First" className="text-xs" />
                  </div>
                  <div>
                    <Label htmlFor="employees-last-name" className="text-xs mb-1">Last Name *</Label>
                    <Input id="employees-last-name" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Last" className="text-xs" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="employees-email" className="text-xs mb-1">Email *</Label>
                  <Input id="employees-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="user@company.com" className="text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-role" className="text-xs mb-1">Role</Label>
                    <select id="employees-role"
                      value={form.role}
                      onChange={(e) => set({ role: e.target.value })}
                      className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="employee">Employee</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
                      <option value="contractor">Contractor</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="employees-status" className="text-xs mb-1">Status</Label>
                    <select id="employees-status"
                      value={form.status}
                      onChange={(e) => set({ status: e.target.value })}
                      className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {wizardStep === 1 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-position" className="text-xs mb-1">Position</Label>
                    <Input id="employees-position" value={form.position} onChange={(e) => set({ position: e.target.value })} placeholder="e.g. Senior Engineer" className="text-xs" />
                  </div>
                  <div>
                    <Label htmlFor="employees-department" className="text-xs mb-1">Department</Label>
                    <Input id="employees-department" value={form.department} onChange={(e) => set({ department: e.target.value })} placeholder="e.g. IT" className="text-xs" />
                  </div>
                </div>
                {isAdmin ? <>
                <div>
                  <Label htmlFor="employees-salary-type" className="text-xs mb-1">Salary Type</Label>
                  <select id="employees-salary-type"
                    value={form.salaryType}
                    onChange={(e) => set({ salaryType: e.target.value })}
                    className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">— None —</option>
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="semi_monthly">Semi-Monthly</option>
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-salary-rate" className="text-xs mb-1">Salary Rate</Label>
                    <Input id="employees-salary-rate" type="number" min="0" step="0.01" value={form.salaryRate} onChange={(e) => set({ salaryRate: e.target.value })} placeholder="0.00" className="text-xs" />
                  </div>
                  <div>
                    <Label htmlFor="employees-commission-rate" className="text-xs mb-1">Commission Rate (%)</Label>
                    <Input id="employees-commission-rate" type="number" min="0" max="100" step="0.01" value={form.commissionRate} onChange={(e) => set({ commissionRate: e.target.value })} placeholder="0.00" className="text-xs" />
                  </div>
                </div>
                </> : <p className="text-xs text-muted-foreground">Only admins can see and change pay.</p>}
              </>
            )}

            {wizardStep === 2 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-hire-date" className="text-xs mb-1">Hire Date</Label>
                    <Input id="employees-hire-date" type="date" value={form.hireDate} onChange={(e) => set({ hireDate: e.target.value })} className="text-xs" />
                  </div>
                  <div>
                    <Label htmlFor="employees-termination-date" className="text-xs mb-1">Termination Date</Label>
                    <Input id="employees-termination-date" type="date" value={form.terminationDate} onChange={(e) => set({ terminationDate: e.target.value })} className="text-xs" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="employees-notes" className="text-xs mb-1">Notes</Label>
                  <Textarea id="employees-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => set({ notes: e.target.value })}
                    className="text-xs resize-none"
                    placeholder="Additional notes…"
                  />
                </div>
                {editing && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      id="isActive"
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => set({ isActive: e.target.checked })}
                      className="accent-blue-500"
                    />
                    <Label htmlFor="isActive" className="text-xs cursor-pointer">Active employee</Label>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Step error */}
          {stepError && <p role="alert" className="text-sm text-red-400">{stepError}</p>}

          {/* Footer */}
          <DialogFooter className="flex flex-row justify-between sm:justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setStepError(''); setWizardStep((s) => (s - 1) as Step); }}
              disabled={wizardStep === 0}
            >
              ← Back
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={requestClose}>Cancel</Button>
              {wizardStep < 2 ? (
                <Button size="sm" onClick={handleNext} className="bg-blue-600 hover:bg-blue-500 text-white">
                  Next →
                </Button>
              ) : (
                <Button size="sm" onClick={handleFinish} disabled={busy} className="bg-blue-600 hover:bg-blue-500 text-white">
                  {busy ? 'Saving…' : editing ? 'Update' : 'Add Employee'}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {discardDialog}
      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} action="Delete" onConfirm={handleDelete}>
        Their PC becomes unassigned. This cannot be undone. If they only left the company, set them to inactive instead.
      </ConfirmDialog>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead
      className="px-4 py-3 text-xs uppercase tracking-wider cursor-pointer select-none hover:text-foreground transition-colors"
      onClick={() => onSort(col)}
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

function StatusBadge({ status, isActive }: { status: string; isActive: boolean }) {
  if (!isActive) {
    return (
      <Badge className="bg-red-900/30 text-red-400 border border-red-700/30 rounded-full h-auto capitalize">
        Inactive
      </Badge>
    );
  }
  const colors: Record<string, string> = {
    active:    'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
    inactive:  'bg-red-900/30 text-red-400 border-red-700/30',
    suspended: 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  };
  return (
    <Badge className={cn('rounded-full border capitalize h-auto', colors[status?.toLowerCase()] ?? 'bg-muted text-muted-foreground border-border')}>
      {status}
    </Badge>
  );
}
