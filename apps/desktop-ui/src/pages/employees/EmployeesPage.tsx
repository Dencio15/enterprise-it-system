import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Plus, Pencil, Eye, RefreshCw,
  ChevronUp, ChevronDown, Check,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import {
  useEmployees, useCreateEmployee, useUpdateEmployee,
  type CreateEmployeeBody,
} from '@/features/employees/useEmployees';
import { useDepartments } from '@/features/employees/useDepartments';
import { usePositions } from '@/features/employees/usePositions';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Field, FieldError, FieldGroup } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/date-picker';
import { InputPhone } from '@/components/ui/input-phone';
import type { Value as PhoneValue } from 'react-phone-number-input';
import { cn } from '@/lib/utils';
import { PageHeader, StatusBadge, EmptyState, TableToolbar } from '@/components/shared';

// ─── Constants ────────────────────────────────────────────────────────────────

const GENDERS = ['Male', 'Female'];
const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated'];
const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Intern', 'Freelance'];
const EMPLOYMENT_STATUSES = ['Active', 'On Leave', 'Terminated', 'Resigned'];
const SUFFIXES = ['Jr.', 'Sr.', 'II', 'III', 'IV', 'V', 'PhD', 'MD', 'Esq.'];

const STEPS = ['Personal Info', 'Contact', 'Employment'] as const;
type Step = 0 | 1 | 2;

const today = new Date().toISOString().split('T')[0];

// ─── Wizard state ─────────────────────────────────────────────────────────────

interface WizardState {
  firstName:             string;
  middleName:            string;
  lastName:              string;
  suffix:                string;
  dateOfBirth:           string;
  gender:                string;
  maritalStatus:         string;
  phone:                 string;
  address:               string;
  emergencyContactName:  string;
  emergencyContactPhone: string;
  departmentId:          string;
  positionId:            string;
  employmentType:        string;
  employmentStatus:      string;
  hireDate:              string;
}

type FieldErrors = Partial<Record<keyof WizardState, string>>;

const emptyWizard: WizardState = {
  firstName: '', middleName: '', lastName: '', suffix: '',
  dateOfBirth: '', gender: '', maritalStatus: '',
  phone: '', address: '',
  emergencyContactName: '', emergencyContactPhone: '',
  departmentId: '', positionId: '',
  employmentType: '', employmentStatus: 'Active',
  hireDate: today,
};

function employeeToWizard(e: Employee): WizardState {
  return {
    firstName:             e.firstName,
    middleName:            e.middleName ?? '',
    lastName:              e.lastName,
    suffix:                e.suffix ?? '',
    dateOfBirth:           e.dateOfBirth?.split('T')[0] ?? '',
    gender:                e.gender ?? '',
    maritalStatus:         e.maritalStatus ?? '',
    phone:                 e.phone ?? '',
    address:               e.address ?? '',
    emergencyContactName:  e.emergencyContactName ?? '',
    emergencyContactPhone: e.emergencyContactPhone ?? '',
    departmentId:          e.departmentId ?? '',
    positionId:            e.positionId ?? '',
    employmentType:        e.employmentType ?? '',
    employmentStatus:      e.employmentStatus ?? 'Active',
    hireDate:              e.hireDate?.split('T')[0] ?? today,
  };
}

type SortCol = 'name' | 'departmentName' | 'positionName' | 'employmentStatus';

// ─── Page ─────────────────────────────────────────────────────────────────────

export function EmployeesPage() {
  const navigate = useNavigate();
  const { data: employees, isLoading, isError, refetch, isFetching } = useEmployees();
  const { data: departments } = useDepartments();
  const { data: positions } = usePositions();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [editing, setEditing]       = useState<Employee | null>(null);
  const [wizardStep, setWizardStep] = useState<Step>(0);
  const [form, setForm]             = useState<WizardState>(emptyWizard);
  const [errors, setErrors]         = useState<FieldErrors>({});
  const [search, setSearch]         = useState('');
  const [sortCol, setSortCol]       = useState<SortCol>('name');
  const [sortAsc, setSortAsc]       = useState(true);
  const [filterDept, setFilterDept]     = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc((v) => !v);
    else { setSortCol(col); setSortAsc(true); }
  }

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const base = (employees ?? []).filter((e) => {
      if (q &&
        !e.name.toLowerCase().includes(q) &&
        !(e.departmentName ?? '').toLowerCase().includes(q) &&
        !(e.positionName ?? '').toLowerCase().includes(q) &&
        !(e.employmentStatus ?? '').toLowerCase().includes(q)
      ) return false;
      if (filterDept && filterDept !== 'all' && e.departmentId !== filterDept) return false;
      if (filterStatus && filterStatus !== 'all' && e.employmentStatus !== filterStatus) return false;
      return true;
    });
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toString().toLowerCase();
      const bv = (b[sortCol] ?? '').toString().toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [employees, search, sortCol, sortAsc, filterDept, filterStatus]);

  function openCreate() {
    setEditing(null); setForm(emptyWizard); setErrors({}); setWizardStep(0); setWizardOpen(true);
  }
  function openEdit(e: Employee) {
    setEditing(e); setForm(employeeToWizard(e)); setErrors({}); setWizardStep(0); setWizardOpen(true);
  }
  function closeWizard() { setWizardOpen(false); setEditing(null); }

  function set(patch: Partial<WizardState>) {
    setForm((f) => ({ ...f, ...patch }));
    const cleared: FieldErrors = {};
    (Object.keys(patch) as Array<keyof WizardState>).forEach((k) => { cleared[k] = undefined; });
    setErrors((prev) => ({ ...prev, ...cleared }));
  }

  function validateStep(step: Step): FieldErrors {
    const e: FieldErrors = {};
    if (step === 0) {
      if (!form.firstName.trim()) e.firstName    = 'First name is required.';
      if (!form.lastName.trim())  e.lastName     = 'Last name is required.';
      if (!form.dateOfBirth)      e.dateOfBirth  = 'Date of birth is required.';
      if (!form.gender)           e.gender       = 'Gender is required.';
      if (!form.maritalStatus)    e.maritalStatus = 'Marital status is required.';
    }
    if (step === 2) {
      if (!form.departmentId) e.departmentId = 'Department is required.';
      if (!form.positionId)   e.positionId   = 'Position is required.';
      if (!form.hireDate)     e.hireDate     = 'Hire date is required.';
    }
    return e;
  }

  function handleNext() {
    const e = validateStep(wizardStep);
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    setErrors({});
    setWizardStep((s) => (s + 1) as Step);
  }

  async function handleFinish() {
    const e = validateStep(wizardStep);
    if (Object.keys(e).length > 0) { setErrors(e); return; }

    const payload: CreateEmployeeBody = {
      firstName:             form.firstName.trim(),
      lastName:              form.lastName.trim(),
      middleName:            form.middleName.trim() || null,
      suffix:                form.suffix || null,
      phone:                 form.phone.trim() || null,
      dateOfBirth:           form.dateOfBirth || null,
      gender:                form.gender || null,
      maritalStatus:         form.maritalStatus || null,
      address:               form.address.trim() || null,
      emergencyContactName:  form.emergencyContactName.trim() || null,
      emergencyContactPhone: form.emergencyContactPhone.trim() || null,
      hireDate:              form.hireDate || null,
      employmentStatus:      form.employmentStatus || 'Active',
      employmentType:        form.employmentType || null,
      departmentId:          form.departmentId || null,
      positionId:            form.positionId || null,
    };

    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...payload });
        toast.success(`${form.firstName} ${form.lastName} updated`);
      } else {
        await create.mutateAsync(payload);
        toast.success(`${form.firstName} ${form.lastName} added`);
      }
      closeWizard();
    } catch {
      setErrors({ firstName: 'Save failed. Please try again.' });
    }
  }

  const busy = create.isPending || update.isPending;

  return (
    <div>
      {/* Header */}
      <PageHeader
        title="Employees"
        subtitle={`${filtered.length} of ${employees?.length ?? 0} records`}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
            </Button>
            <Button size="sm" onClick={openCreate}><Plus size={13} /> Add Employee</Button>
          </div>
        }
      />

      {/* Stat cards */}
      {!isLoading && !isError && (
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total',      value: employees?.length ?? 0,                                               color: 'text-foreground'  },
            { label: 'Active',     value: (employees ?? []).filter(e => e.employmentStatus === 'Active').length,    color: 'text-emerald-400' },
            { label: 'On Leave',   value: (employees ?? []).filter(e => e.employmentStatus === 'On Leave').length,  color: 'text-amber-400'   },
            { label: 'Terminated', value: (employees ?? []).filter(e => e.employmentStatus === 'Terminated').length, color: 'text-red-400'     },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-card rounded-lg border border-border px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn('text-xl font-semibold mt-0.5', color)}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Toolbar */}
      {(employees?.length ?? 0) > 0 && (
        <TableToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search employees…"
        >
          <Select value={filterDept} onValueChange={setFilterDept}>
            <SelectTrigger className="w-40 text-xs h-8">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {(departments ?? []).map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-36 text-xs h-8">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {EMPLOYMENT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableToolbar>
      )}

      {isLoading && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </div>
      )}
      {isError && (
        <EmptyState icon={Users} heading="Failed to load employees." />
      )}
      {!isLoading && !isError && (employees?.length ?? 0) === 0 && (
        <EmptyState
          icon={Users}
          heading="No employees yet."
          action={{ label: 'Add the first one', onClick: openCreate }}
        />
      )}

      {/* Table */}
      {!isLoading && !isError && (employees?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow className="border-b border text-left text-xs text-muted-foreground uppercase tracking-wider">
                <SortTh label="Name"        col="name"             active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Department"  col="departmentName"   active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Position"    col="positionName"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Status"      col="employmentStatus" active={sortCol} asc={sortAsc} onSort={toggleSort} />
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
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center shrink-0 uppercase">
                        {e.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                      </div>
                      <div>
                        <div className="text-foreground font-medium text-sm">{e.name}</div>
                        {e.phone && <div className="text-xs text-muted-foreground">{e.phone}</div>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{e.departmentName ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{e.positionName ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3"><StatusBadge status={e.employmentStatus} /></TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => navigate(`/employees/${e.id}`)}>
                        <Eye size={13} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => openEdit(e)}>
                        <Pencil size={13} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Wizard modal */}
      <Dialog open={wizardOpen} onOpenChange={(open) => { if (!open) closeWizard(); }}>
        <DialogContent
          className="max-w-lg gap-0 p-0 overflow-hidden"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Step {wizardStep + 1} of {STEPS.length}</p>
              <DialogTitle className="text-base font-semibold">
                {editing ? 'Edit Employee' : 'Add Employee'}
              </DialogTitle>
            </div>
          </DialogHeader>

          {/* Step track */}
          <div className="flex items-start px-6 py-4 border-b border-border bg-muted/30">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ring-2 transition-all',
                    i === wizardStep ? 'bg-primary text-primary-foreground ring-primary/30'
                      : i < wizardStep ? 'bg-emerald-500 text-white ring-emerald-500/30'
                        : 'bg-muted text-muted-foreground ring-border',
                  )}>
                    {i < wizardStep ? <Check size={13} /> : i + 1}
                  </div>
                  <span className={cn(
                    'text-[11px] font-medium whitespace-nowrap',
                    i === wizardStep ? 'text-foreground'
                      : i < wizardStep ? 'text-emerald-500'
                        : 'text-muted-foreground',
                  )}>
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={cn('flex-1 h-px mx-3 mb-4 transition-colors', i < wizardStep ? 'bg-emerald-500' : 'bg-border')} />
                )}
              </div>
            ))}
          </div>

          {/* Step content */}
          <div className="px-6 py-5 space-y-4 max-h-[52vh] overflow-y-auto">

            {/* ── Step 1: Personal Info ── */}
            {wizardStep === 0 && (
              <FieldGroup>
                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.firstName ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">First Name <span className="text-destructive">*</span></label>
                    <Input autoFocus aria-invalid={!!errors.firstName} value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="First" />
                    <FieldError>{errors.firstName}</FieldError>
                  </Field>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Middle Name<span className="text-muted-foreground pl-1"> (Optional)</span></label>
                    <Input value={form.middleName} onChange={(e) => set({ middleName: e.target.value })} placeholder="Middle" />
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <Field data-invalid={errors.lastName ? true : undefined}>
                      <label className="text-xs font-medium text-foreground">Last Name <span className="text-destructive">*</span></label>
                      <Input aria-invalid={!!errors.lastName} value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Last" />
                      <FieldError>{errors.lastName}</FieldError>
                    </Field>
                  </div>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Suffix</label>
                    <Select value={form.suffix} onValueChange={(v) => set({ suffix: v })}>
                      <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                      <SelectContent>
                        {SUFFIXES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.dateOfBirth ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Date of Birth <span className="text-destructive">*</span></label>
                    <DatePicker
                      value={form.dateOfBirth || undefined}
                      onValueChange={(v) => set({ dateOfBirth: v ?? '' })}
                      placeholder="Pick a date"
                      aria-invalid={!!errors.dateOfBirth}
                      captionLayout="dropdown"
                      startMonth={new Date(1940, 0, 1)}
                      endMonth={new Date(new Date().getFullYear() - 15, 11, 31)}
                    />
                    <FieldError>{errors.dateOfBirth}</FieldError>
                  </Field>
                  <Field data-invalid={errors.gender ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Gender <span className="text-destructive">*</span></label>
                    <Select value={form.gender} onValueChange={(v) => set({ gender: v })}>
                      <SelectTrigger aria-invalid={!!errors.gender}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {GENDERS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FieldError>{errors.gender}</FieldError>
                  </Field>
                </div>

                <Field data-invalid={errors.maritalStatus ? true : undefined}>
                  <label className="text-xs font-medium text-foreground">Marital Status <span className="text-destructive">*</span></label>
                  <Select value={form.maritalStatus} onValueChange={(v) => set({ maritalStatus: v })}>
                    <SelectTrigger aria-invalid={!!errors.maritalStatus}><SelectValue placeholder="Select…" /></SelectTrigger>
                    <SelectContent>
                      {MARITAL_STATUSES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FieldError>{errors.maritalStatus}</FieldError>
                </Field>
              </FieldGroup>
            )}

            {/* ── Step 2: Contact ── */}
            {wizardStep === 1 && (
              <FieldGroup>
                <Field>
                  <label className="text-xs font-medium text-foreground">Phone</label>
                  <InputPhone
                    value={form.phone as PhoneValue}
                    onChange={(v) => set({ phone: v ?? '' })}
                    placeholder="Phone number"
                  />
                </Field>
                <Field>
                  <label className="text-xs font-medium text-foreground">Address</label>
                  <Textarea rows={3} className="resize-none" value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="Street, City, State, ZIP" />
                </Field>
                <div className="pt-2 border-t border-border">
                  <p className="text-xs font-semibold text-foreground mb-3">Emergency Contact</p>
                  <div className="grid grid-cols-2 gap-4">
                    <Field>
                      <label className="text-xs font-medium text-foreground">Name</label>
                      <Input value={form.emergencyContactName} onChange={(e) => set({ emergencyContactName: e.target.value })} placeholder="Full name" />
                    </Field>
                    <Field>
                      <label className="text-xs font-medium text-foreground">Phone</label>
                      <InputPhone
                        value={form.emergencyContactPhone as PhoneValue}
                        onChange={(v) => set({ emergencyContactPhone: v ?? '' })}
                        placeholder="Phone number"
                      />
                    </Field>
                  </div>
                </div>
              </FieldGroup>
            )}

            {/* ── Step 3: Employment ── */}
            {wizardStep === 2 && (
              <FieldGroup>
                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.departmentId ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Department <span className="text-destructive">*</span></label>
                    <Select value={form.departmentId} onValueChange={(v) => set({ departmentId: v })}>
                      <SelectTrigger aria-invalid={!!errors.departmentId}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {(departments ?? []).map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FieldError>{errors.departmentId}</FieldError>
                  </Field>
                  <Field data-invalid={errors.positionId ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Position <span className="text-destructive">*</span></label>
                    <Select value={form.positionId} onValueChange={(v) => set({ positionId: v })}>
                      <SelectTrigger aria-invalid={!!errors.positionId}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {(positions ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FieldError>{errors.positionId}</FieldError>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <label className="text-xs font-medium text-foreground">Employment Type</label>
                    <Select value={form.employmentType} onValueChange={(v) => set({ employmentType: v })}>
                      <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {EMPLOYMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Employment Status</label>
                    <Select value={form.employmentStatus} onValueChange={(v) => set({ employmentStatus: v })}>
                      <SelectTrigger><SelectValue placeholder="Active" /></SelectTrigger>
                      <SelectContent>
                        {EMPLOYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field data-invalid={errors.hireDate ? true : undefined}>
                  <label className="text-xs font-medium text-foreground">Hire Date <span className="text-destructive">*</span></label>
                  <DatePicker
                    value={form.hireDate || undefined}
                    onValueChange={(v) => set({ hireDate: v ?? '' })}
                    aria-invalid={!!errors.hireDate}
                    placeholder="Pick hire date"
                    captionLayout="dropdown"
                    startMonth={new Date(2000, 0, 1)}
                    endMonth={new Date(new Date().getFullYear() + 1, 11, 31)}
                  />
                  <FieldError>{errors.hireDate}</FieldError>
                </Field>
              </FieldGroup>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20">
            <Button variant="outline" size="sm" onClick={() => { setErrors({}); setWizardStep((s) => (s - 1) as Step); }} disabled={wizardStep === 0}>
              ← Back
            </Button>
            {wizardStep < STEPS.length - 1 ? (
              <Button size="sm" onClick={handleNext}>Next →</Button>
            ) : (
              <Button size="sm" onClick={handleFinish} disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Update Employee' : 'Add Employee'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead className="px-4 py-3 text-xs uppercase tracking-wider cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => onSort(col)}>
      <span className="flex items-center gap-1">
        {label}
        <span className="text-muted-foreground/40">
          {isActive ? (asc ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <ChevronUp size={11} className="opacity-20" />}
        </span>
      </span>
    </TableHead>
  );
}
