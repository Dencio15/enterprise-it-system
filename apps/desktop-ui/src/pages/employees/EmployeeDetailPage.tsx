import { useState, type ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, User, Pencil, RefreshCw, FileText, Monitor,
  BriefcaseBusiness, Building2, CalendarDays, ContactRound, HeartHandshake,
  MapPin, Phone, ShieldCheck, type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Field, FieldError, FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/ui/date-picker';
import { InputPhone } from '@/components/ui/input-phone';
import type { Value as PhoneValue } from 'react-phone-number-input';
import { useEmployee, useUpdateEmployee, type CreateEmployeeBody } from '@/features/employees/useEmployees';
import { useDepartments } from '@/features/employees/useDepartments';
import { usePositions } from '@/features/employees/usePositions';
import { useMachines } from '@/features/machines/useMachines';
import { useEmployeeForms } from '@/features/forms/useForms';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Employee } from '@enterprise-it/shared';

// ─── Constants ────────────────────────────────────────────────────────────────

const GENDERS = ['Male', 'Female'];
const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated'];
const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Intern', 'Freelance'];
const EMPLOYMENT_STATUSES = ['Active', 'On Leave', 'Terminated', 'Resigned'];
const SUFFIXES = ['Jr.', 'Sr.', 'II', 'III', 'IV', 'V', 'PhD', 'MD', 'Esq.'];
const STEPS = ['Personal Info', 'Contact', 'Employment'] as const;
type Step = 0 | 1 | 2;

const today = new Date().toISOString().split('T')[0];

interface WizardState {
  firstName: string; middleName: string; lastName: string; suffix: string;
  dateOfBirth: string; gender: string; maritalStatus: string;
  phone: string; address: string;
  emergencyContactName: string; emergencyContactPhone: string;
  departmentId: string; positionId: string;
  employmentType: string; employmentStatus: string; hireDate: string;
}

type FieldErrors = Partial<Record<keyof WizardState, string>>;

function employeeToWizard(e: Employee): WizardState {
  return {
    firstName: e.firstName, middleName: e.middleName ?? '', lastName: e.lastName,
    suffix: e.suffix ?? '', dateOfBirth: e.dateOfBirth?.split('T')[0] ?? '',
    gender: e.gender ?? '', maritalStatus: e.maritalStatus ?? '',
    phone: e.phone ?? '', address: e.address ?? '',
    emergencyContactName: e.emergencyContactName ?? '',
    emergencyContactPhone: e.emergencyContactPhone ?? '',
    departmentId: e.departmentId ?? '', positionId: e.positionId ?? '',
    employmentType: e.employmentType ?? '', employmentStatus: e.employmentStatus ?? 'Active',
    hireDate: e.hireDate?.split('T')[0] ?? today,
  };
}

const STATUS_COLORS: Record<string, string> = {
  active:     'border-emerald-700/30 bg-emerald-900/30 text-emerald-400',
  'on leave': 'border-amber-700/30 bg-amber-900/30 text-amber-400',
  terminated: 'border-red-700/30 bg-red-900/30 text-red-400',
  resigned:   'border-slate-700/30 bg-slate-900/30 text-slate-400',
};

const FORM_STATUS_COLORS: Record<string, string> = {
  Draft:           'bg-muted text-muted-foreground border-border',
  PendingApproval: 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  Approved:        'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
  Rejected:        'bg-red-900/30 text-red-400 border-red-700/30',
  Completed:       'bg-blue-900/30 text-blue-400 border-blue-700/30',
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: employee, isLoading, isError } = useEmployee(id);
  const { data: machines = [] } = useMachines();
  const { data: departments } = useDepartments();
  const { data: positions } = usePositions();
  const { data: forms = [] } = useEmployeeForms(id);
  const update = useUpdateEmployee();

  const [editOpen, setEditOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<Step>(0);
  const [form, setFormState] = useState<WizardState>(() =>
    employee ? employeeToWizard(employee) : {
      firstName: '', middleName: '', lastName: '', suffix: '',
      dateOfBirth: '', gender: '', maritalStatus: '',
      phone: '', address: '', emergencyContactName: '', emergencyContactPhone: '',
      departmentId: '', positionId: '', employmentType: '', employmentStatus: 'Active', hireDate: today,
    });
  const [errors, setErrors] = useState<FieldErrors>({});

  const assignedMachine = machines.find((m) => m.assignedEmployeeId === id);

  function openEdit() {
    if (employee) { setFormState(employeeToWizard(employee)); setErrors({}); setWizardStep(0); setEditOpen(true); }
  }

  function set(patch: Partial<WizardState>) {
    setFormState((f) => ({ ...f, ...patch }));
    const cleared: FieldErrors = {};
    (Object.keys(patch) as Array<keyof WizardState>).forEach((k) => { cleared[k] = undefined; });
    setErrors((prev) => ({ ...prev, ...cleared }));
  }

  function validateStep(step: Step): FieldErrors {
    const e: FieldErrors = {};
    if (step === 0) {
      if (!form.firstName.trim()) e.firstName = 'First name is required.';
      if (!form.lastName.trim())  e.lastName  = 'Last name is required.';
      if (!form.dateOfBirth)      e.dateOfBirth = 'Date of birth is required.';
      if (!form.gender)           e.gender = 'Gender is required.';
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
    setErrors({}); setWizardStep((s) => (s + 1) as Step);
  }

  async function handleFinish() {
    const e = validateStep(wizardStep);
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    if (!id) return;
    const payload: CreateEmployeeBody = {
      firstName: form.firstName.trim(), lastName: form.lastName.trim(),
      middleName: form.middleName.trim() || null, suffix: form.suffix || null,
      phone: form.phone.trim() || null, dateOfBirth: form.dateOfBirth || null,
      gender: form.gender || null, maritalStatus: form.maritalStatus || null,
      address: form.address.trim() || null,
      emergencyContactName: form.emergencyContactName.trim() || null,
      emergencyContactPhone: form.emergencyContactPhone.trim() || null,
      hireDate: form.hireDate || null, employmentStatus: form.employmentStatus || 'Active',
      employmentType: form.employmentType || null,
      departmentId: form.departmentId || null, positionId: form.positionId || null,
    };
    try {
      await update.mutateAsync({ id, ...payload });
      toast.success('Employee updated');
      setEditOpen(false);
    } catch {
      setErrors({ firstName: 'Save failed. Please try again.' });
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <User size={32} className="opacity-30" />
        <p className="text-sm">Employee not found.</p>
        <Button variant="link" size="sm" onClick={() => navigate('/employees')}>Back to Employees</Button>
      </div>
    );
  }

  const statusKey = employee.employmentStatus?.toLowerCase() ?? '';
  const initials = getInitials(employee.firstName, employee.lastName);
  const dateOfBirth = formatDate(employee.dateOfBirth);
  const hireDate = formatDate(employee.hireDate);
  const age = getAge(employee.dateOfBirth);
  const tenure = getTenure(employee.hireDate);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" onClick={() => navigate('/employees')}>
          <ArrowLeft size={15} /> Employees
        </Button>
        <Button size="sm" variant="outline" onClick={openEdit} className="shrink-0">
          <Pencil size={12} /> Edit
        </Button>
      </div>

      <section className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="flex flex-col gap-4 border-b border-border bg-muted/25 px-5 py-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary text-xl font-semibold text-primary-foreground">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold text-foreground">{employee.name}</h1>
              <Badge variant="outline" className={cn('rounded-full text-xs capitalize shrink-0', STATUS_COLORS[statusKey] ?? 'border-border bg-muted text-muted-foreground')}>
                {employee.employmentStatus}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {employee.positionName ?? 'Unassigned position'}
              {employee.departmentName ? ` · ${employee.departmentName}` : ''}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:w-[300px]">
            <StatPill icon={BriefcaseBusiness} label="Type" value={employee.employmentType ?? '—'} />
            <StatPill icon={CalendarDays} label="Tenure" value={tenure ?? '—'} />
          </div>
        </div>
        <div className="grid gap-px bg-border md:grid-cols-3">
          <HeaderFact icon={Phone} label="Phone" value={employee.phone ?? '—'} />
          <HeaderFact icon={Building2} label="Department" value={employee.departmentName ?? '—'} />
          <HeaderFact icon={ShieldCheck} label="Employee status" value={employee.employmentStatus} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Section icon={ContactRound} title="Profile">
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem label="Full name" value={employee.name} />
              <DetailItem label="Date of birth" value={age ? `${dateOfBirth} (${age})` : dateOfBirth} />
              <DetailItem label="Gender" value={employee.gender ?? '—'} />
              <DetailItem label="Marital status" value={employee.maritalStatus ?? '—'} />
            </div>
          </Section>

          <Section icon={BriefcaseBusiness} title="Employment">
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem label="Department" value={employee.departmentName ?? '—'} />
              <DetailItem label="Position" value={employee.positionName ?? '—'} />
              <DetailItem label="Employment type" value={employee.employmentType ?? '—'} />
              <DetailItem label="Hire date" value={hireDate} />
              <DetailItem label="Status" value={employee.employmentStatus} />
              <DetailItem label="Last updated" value={formatDate(employee.updatedAt)} />
            </div>
          </Section>

          <Section icon={MapPin} title="Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              <DetailItem label="Phone" value={employee.phone ?? '—'} />
              <DetailItem label="Address" value={employee.address ?? '—'} wide />
            </div>
          </Section>
        </div>

        <aside className="space-y-4">
          <Section icon={Monitor} title="Assigned Machine">
            {assignedMachine ? (
              <button
                onClick={() => navigate(`/machines/${assignedMachine.id}`)}
                className="w-full rounded-lg border border-border bg-muted/20 p-3 text-left transition-colors hover:bg-muted"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{assignedMachine.hostname}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{assignedMachine.ipAddress ?? assignedMachine.macAddress}</p>
                  </div>
                  <MachineStatusBadge status={assignedMachine.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <DetailMini label="OS" value={assignedMachine.os ?? '—'} />
                  <DetailMini label="Last seen" value={formatDate(assignedMachine.lastSeenAt)} />
                </div>
              </button>
            ) : (
              <EmptyPanel>No machine assigned.</EmptyPanel>
            )}
          </Section>

          <Section icon={HeartHandshake} title="Emergency Contact">
            {(employee.emergencyContactName || employee.emergencyContactPhone) ? (
              <div className="space-y-3">
                <DetailItem label="Name" value={employee.emergencyContactName ?? '—'} />
                <DetailItem label="Phone" value={employee.emergencyContactPhone ?? '—'} />
              </div>
            ) : (
              <EmptyPanel>No emergency contact saved.</EmptyPanel>
            )}
          </Section>

          <Section icon={FileText} title="Linked Forms" count={forms.length}>
            {forms.length === 0 ? (
              <EmptyPanel>No forms linked to this employee.</EmptyPanel>
            ) : (
              <div className="space-y-2">
                {forms.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => navigate('/forms')}
                    className="w-full rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-muted"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{f.title}</span>
                      <span className={cn('shrink-0 rounded border px-1.5 py-0.5 text-[10px]', FORM_STATUS_COLORS[f.status] ?? 'bg-muted text-muted-foreground border-border')}>
                        {f.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] capitalize text-muted-foreground">
                      {f.type.replace('_', ' ')} · {formatDate(f.createdAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Section>
        </aside>
      </div>

      {/* Edit Wizard */}
      <Dialog open={editOpen} onOpenChange={(open) => { if (!open) setEditOpen(false); }}>
        <DialogContent className="max-w-lg gap-0 p-0 overflow-hidden" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Step {wizardStep + 1} of {STEPS.length}</p>
              <DialogTitle className="text-base font-semibold">Edit Employee</DialogTitle>
            </div>
          </DialogHeader>

          {/* Step track */}
          <div className="flex items-start px-6 py-4 border-b border-border bg-muted/30">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div className={cn('w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ring-2 transition-all',
                    i === wizardStep ? 'bg-primary text-primary-foreground ring-primary/30'
                      : i < wizardStep ? 'bg-emerald-500 text-white ring-emerald-500/30'
                        : 'bg-muted text-muted-foreground ring-border')}>
                    {i < wizardStep ? '✓' : i + 1}
                  </div>
                  <span className={cn('text-[11px] font-medium whitespace-nowrap',
                    i === wizardStep ? 'text-foreground' : i < wizardStep ? 'text-emerald-500' : 'text-muted-foreground')}>
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={cn('flex-1 h-px mx-3 mb-4 transition-colors', i < wizardStep ? 'bg-emerald-500' : 'bg-border')} />
                )}
              </div>
            ))}
          </div>

          <div className="px-6 py-5 space-y-4 max-h-[52vh] overflow-y-auto">
            {wizardStep === 0 && (
              <FieldGroup>
                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.firstName ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">First Name <span className="text-destructive">*</span></label>
                    <Input autoFocus aria-invalid={!!errors.firstName} value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} />
                    <FieldError>{errors.firstName}</FieldError>
                  </Field>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Middle Name</label>
                    <Input value={form.middleName} onChange={(e) => set({ middleName: e.target.value })} />
                  </Field>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <Field data-invalid={errors.lastName ? true : undefined}>
                      <label className="text-xs font-medium text-foreground">Last Name <span className="text-destructive">*</span></label>
                      <Input aria-invalid={!!errors.lastName} value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
                      <FieldError>{errors.lastName}</FieldError>
                    </Field>
                  </div>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Suffix</label>
                    <Select value={form.suffix} onValueChange={(v) => set({ suffix: v })}>
                      <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                      <SelectContent>{SUFFIXES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.dateOfBirth ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Date of Birth <span className="text-destructive">*</span></label>
                    <DatePicker value={form.dateOfBirth || undefined} onValueChange={(v) => set({ dateOfBirth: v ?? '' })} placeholder="Pick a date" captionLayout="dropdown" startMonth={new Date(1940, 0, 1)} endMonth={new Date(new Date().getFullYear() - 15, 11, 31)} />
                    <FieldError>{errors.dateOfBirth}</FieldError>
                  </Field>
                  <Field data-invalid={errors.gender ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Gender <span className="text-destructive">*</span></label>
                    <Select value={form.gender} onValueChange={(v) => set({ gender: v })}>
                      <SelectTrigger aria-invalid={!!errors.gender}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{GENDERS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
                    </Select>
                    <FieldError>{errors.gender}</FieldError>
                  </Field>
                </div>
                <Field data-invalid={errors.maritalStatus ? true : undefined}>
                  <label className="text-xs font-medium text-foreground">Marital Status <span className="text-destructive">*</span></label>
                  <Select value={form.maritalStatus} onValueChange={(v) => set({ maritalStatus: v })}>
                    <SelectTrigger aria-invalid={!!errors.maritalStatus}><SelectValue placeholder="Select…" /></SelectTrigger>
                    <SelectContent>{MARITAL_STATUSES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                  </Select>
                  <FieldError>{errors.maritalStatus}</FieldError>
                </Field>
              </FieldGroup>
            )}

            {wizardStep === 1 && (
              <FieldGroup>
                <Field>
                  <label className="text-xs font-medium text-foreground">Phone</label>
                  <InputPhone value={form.phone as PhoneValue} onChange={(v) => set({ phone: v ?? '' })} placeholder="Phone number" />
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
                      <InputPhone value={form.emergencyContactPhone as PhoneValue} onChange={(v) => set({ emergencyContactPhone: v ?? '' })} placeholder="Phone number" />
                    </Field>
                  </div>
                </div>
              </FieldGroup>
            )}

            {wizardStep === 2 && (
              <FieldGroup>
                <div className="grid grid-cols-2 gap-4">
                  <Field data-invalid={errors.departmentId ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Department <span className="text-destructive">*</span></label>
                    <Select value={form.departmentId} onValueChange={(v) => set({ departmentId: v })}>
                      <SelectTrigger aria-invalid={!!errors.departmentId}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{(departments ?? []).map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <FieldError>{errors.departmentId}</FieldError>
                  </Field>
                  <Field data-invalid={errors.positionId ? true : undefined}>
                    <label className="text-xs font-medium text-foreground">Position <span className="text-destructive">*</span></label>
                    <Select value={form.positionId} onValueChange={(v) => set({ positionId: v })}>
                      <SelectTrigger aria-invalid={!!errors.positionId}><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{(positions ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <FieldError>{errors.positionId}</FieldError>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Field>
                    <label className="text-xs font-medium text-foreground">Employment Type</label>
                    <Select value={form.employmentType} onValueChange={(v) => set({ employmentType: v })}>
                      <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{EMPLOYMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <label className="text-xs font-medium text-foreground">Employment Status</label>
                    <Select value={form.employmentStatus} onValueChange={(v) => set({ employmentStatus: v })}>
                      <SelectTrigger><SelectValue placeholder="Active" /></SelectTrigger>
                      <SelectContent>{EMPLOYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                </div>
                <Field data-invalid={errors.hireDate ? true : undefined}>
                  <label className="text-xs font-medium text-foreground">Hire Date <span className="text-destructive">*</span></label>
                  <DatePicker value={form.hireDate || undefined} onValueChange={(v) => set({ hireDate: v ?? '' })} placeholder="Pick hire date" captionLayout="dropdown" startMonth={new Date(2000, 0, 1)} endMonth={new Date(new Date().getFullYear() + 1, 11, 31)} />
                  <FieldError>{errors.hireDate}</FieldError>
                </Field>
              </FieldGroup>
            )}
          </div>

          <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/20">
            <Button variant="outline" size="sm" onClick={() => { setErrors({}); setWizardStep((s) => (s - 1) as Step); }} disabled={wizardStep === 0}>
              ← Back
            </Button>
            {wizardStep < STEPS.length - 1 ? (
              <Button size="sm" onClick={handleNext}>Next →</Button>
            ) : (
              <Button size="sm" onClick={handleFinish} disabled={update.isPending}>
                {update.isPending ? 'Saving…' : 'Update Employee'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: LucideIcon;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Icon size={14} />
          {title}
          {typeof count === 'number' && count > 0 && (
            <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {count}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function HeaderFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-card px-5 py-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon size={15} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

function StatPill({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-background/60 px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon size={12} />
        {label}
      </div>
      <p className="mt-1 truncate text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function DetailItem({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn('rounded-lg border border-border bg-muted/15 px-3 py-2.5', wide && 'sm:col-span-2')}>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{value}</p>
    </div>
  );
}

function DetailMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md bg-background/70 px-2 py-1.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="truncate text-xs text-foreground">{value}</p>
    </div>
  );
}

function EmptyPanel({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/10 px-3 py-4 text-center text-xs text-muted-foreground">
      {children}
    </div>
  );
}

function MachineStatusBadge({ status }: { status: string }) {
  return (
    <span className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[10px]', {
      'bg-emerald-900/30 text-emerald-400 border-emerald-700/30': status === 'Online',
      'bg-amber-900/30 text-amber-400 border-amber-700/30': status === 'Pending',
      'bg-muted text-muted-foreground border-border': status === 'Offline',
    })}>
      {status}
    </span>
  );
}

function getInitials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const [datePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return '—';
  return new Date(year, month - 1, day).toLocaleDateString();
}

function getAge(value: string | null | undefined) {
  if (!value) return null;
  const [datePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return null;

  const now = new Date();
  let age = now.getFullYear() - year;
  const hadBirthday = now.getMonth() > month - 1 || (now.getMonth() === month - 1 && now.getDate() >= day);
  if (!hadBirthday) age -= 1;
  return age > 0 ? `${age} yrs` : null;
}

function getTenure(value: string | null | undefined) {
  if (!value) return null;
  const [datePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return null;

  const start = new Date(year, month - 1, day);
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) return null;
  if (months < 12) return `${months} mo`;

  const years = Math.floor(months / 12);
  const remainder = months % 12;
  return remainder > 0 ? `${years} yr ${remainder} mo` : `${years} yr`;
}
