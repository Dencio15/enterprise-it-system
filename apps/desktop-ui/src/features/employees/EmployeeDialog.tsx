import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import { useDiscardGuard } from '@/components/ConfirmDialog';
import { Dropdown } from '@/components/Dropdown';
import { PickOrAdd } from '@/components/PickOrAdd';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { usePermissions } from '@/lib/permissions';
import { departments, positions } from './jobs';
import { useCreateEmployee, useEmployees, useUpdateEmployee, type CreateEmployeeBody } from './useEmployees';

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

const ROLE_OPTIONS = [['employee', 'Employee'], ['manager', 'Manager'], ['admin', 'Admin'], ['contractor', 'Contractor']] as const;
const STATUS_OPTIONS = [['active', 'Active'], ['inactive', 'Inactive'], ['suspended', 'Suspended']] as const;
const SALARY_OPTIONS = [['', 'None'], ['hourly', 'Hourly'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['semi_monthly', 'Semi-monthly'], ['monthly', 'Monthly'], ['annual', 'Annual']] as const;

const STEPS = ['Personal info', 'Position and pay', 'Employment'] as const;
type Step = 0 | 1 | 2;

/** Adds an employee, or changes the given one. Mount it to open it. */
export function EmployeeDialog({ employee: editing, onClose }: { employee: Employee | null; onClose: () => void }) {
  const { data: people = [] } = useEmployees();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const { seesPay } = usePermissions();
  const [wizardStep, setWizardStep] = useState<Step>(0);
  const [start] = useState<WizardState>(() => (editing ? employeeToWizard(editing) : emptyWizard));
  const [form, setForm] = useState<WizardState>(start);
  const [stepError, setStepError] = useState('');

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
      // The server ignores pay from anyone but an admin or HR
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
      onClose();
    } catch (e) {
      setStepError(e instanceof Error ? e.message : 'Save failed. Please try again.');
    }
  }

  const { requestClose, discardDialog } = useDiscardGuard(() => JSON.stringify(form) !== JSON.stringify(start), onClose);
  const busy = create.isPending || update.isPending;

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open && !busy) requestClose(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit employee' : 'Add employee'}</DialogTitle>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center pb-4 border-b border-slate-700">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center">
                <div className={`flex items-center gap-1.5 text-xs ${i === wizardStep ? 'text-blue-400 font-medium' : i < wizardStep ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${i === wizardStep ? 'border-blue-500 bg-blue-500/20 text-blue-400' : i < wizardStep ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-slate-600 text-muted-foreground'}`}>
                    {i < wizardStep ? '✓' : i + 1}
                  </div>
                  <span className="hidden sm:block">{label}</span>
                </div>
                {i < STEPS.length - 1 && <ChevronRight size={12} className="text-muted-foreground/40 mx-2" />}
              </div>
            ))}
          </div>

          {/* Step content */}
          <form id="employee-form" className="px-1 py-1 -mx-1 space-y-4 max-h-[55vh] overflow-y-auto"
            // A held Enter would run through the steps and save
            onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat && !(e.target instanceof HTMLTextAreaElement)) e.preventDefault(); }}
            onSubmit={(e) => { e.preventDefault(); if (wizardStep < 2) handleNext(); else void handleFinish(); }}>
            {wizardStep === 0 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-first-name" className="block mb-1.5 text-xs text-muted-foreground">First name *</Label>
                    <Input id="employees-first-name" autoFocus value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="First" />
                  </div>
                  <div>
                    <Label htmlFor="employees-last-name" className="block mb-1.5 text-xs text-muted-foreground">Last name *</Label>
                    <Input id="employees-last-name" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Last" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="employees-email" className="block mb-1.5 text-xs text-muted-foreground">Email *</Label>
                  <Input id="employees-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="user@company.com" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-role" className="block mb-1.5 text-xs text-muted-foreground">Role</Label>
                    <Dropdown id="employees-role" value={form.role} onChange={(role) => set({ role })} options={ROLE_OPTIONS} />
                  </div>
                  <div>
                    <Label htmlFor="employees-status" className="block mb-1.5 text-xs text-muted-foreground">Status</Label>
                    <Dropdown id="employees-status" value={form.status} onChange={(status) => set({ status })} options={STATUS_OPTIONS} />
                  </div>
                </div>
              </>
            )}

            {wizardStep === 1 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-department" className="block mb-1.5 text-xs text-muted-foreground">Department</Label>
                    <PickOrAdd id="employees-department" autoFocus value={form.department} onChange={(department) => set({ department })} options={departments(people)} addLabel="Add a department…" />
                  </div>
                  <div>
                    <Label htmlFor="employees-position" className="block mb-1.5 text-xs text-muted-foreground">Position</Label>
                    <PickOrAdd id="employees-position" value={form.position} onChange={(position) => set({ position })} options={positions(people, form.department)} addLabel="Add a position…" />
                  </div>
                </div>
                {seesPay ? <>
                <div>
                  <Label htmlFor="employees-salary-type" className="block mb-1.5 text-xs text-muted-foreground">Salary type</Label>
                  <Dropdown id="employees-salary-type" value={form.salaryType} onChange={(salaryType) => set({ salaryType })} options={SALARY_OPTIONS} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-salary-rate" className="block mb-1.5 text-xs text-muted-foreground">Salary rate</Label>
                    <Input id="employees-salary-rate" type="number" min="0" step="0.01" value={form.salaryRate} onChange={(e) => set({ salaryRate: e.target.value })} placeholder="0.00" />
                  </div>
                  <div>
                    <Label htmlFor="employees-commission-rate" className="block mb-1.5 text-xs text-muted-foreground">Commission rate (%)</Label>
                    <Input id="employees-commission-rate" type="number" min="0" max="100" step="0.01" value={form.commissionRate} onChange={(e) => set({ commissionRate: e.target.value })} placeholder="0.00" />
                  </div>
                </div>
                </> : <p className="text-xs text-muted-foreground">Only admins and HR can see and change pay.</p>}
              </>
            )}

            {wizardStep === 2 && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="employees-hire-date" className="block mb-1.5 text-xs text-muted-foreground">Hire date</Label>
                    <Input id="employees-hire-date" autoFocus type="date" value={form.hireDate} onChange={(e) => set({ hireDate: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="employees-termination-date" className="block mb-1.5 text-xs text-muted-foreground">End date</Label>
                    <Input id="employees-termination-date" type="date" value={form.terminationDate} onChange={(e) => set({ terminationDate: e.target.value })} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="employees-notes" className="block mb-1.5 text-xs text-muted-foreground">Notes</Label>
                  <Textarea id="employees-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => set({ notes: e.target.value })}
                    className="resize-none"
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
          </form>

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
                <Button type="submit" form="employee-form" size="sm">
                  Next →
                </Button>
              ) : (
                <Button type="submit" form="employee-form" size="sm" disabled={busy}>
                  {busy ? 'Saving…' : editing ? 'Update' : 'Add employee'}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {discardDialog}
    </>
  );
}
