import { useState, type ReactNode } from 'react';
import { ArrowLeft, Briefcase, CalendarDays, KeyRound, Mail, Monitor, StickyNote, UserRound, Wallet, type LucideIcon } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/PageState';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmployeeDialog } from '@/features/employees/EmployeeDialog';
import { EmployeeStatus } from '@/features/employees/EmployeeStatus';
import { useDeleteEmployee, useEmployees } from '@/features/employees/useEmployees';
import { useInventory } from '@/features/inventory/useInventory';
import { useMachines } from '@/features/machines/useMachines';
import { CreateUserDialog } from '@/features/users/CreateUserDialog';
import { useUsers } from '@/features/users/useUsers';
import { ROLE_NAMES, usePermissions } from '@/lib/permissions';

export function EmployeePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const openedDirectly = useLocation().key === 'default';
  const { data: employees = [], isLoading, isError, error, refetch } = useEmployees();
  const remove = useDeleteEmployee();
  const { isAdmin, canEditPeople, seesPay, pages } = usePermissions();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isLoading) return <LoadingState what="this employee" />;
  const e = employees.find((x) => x.id === id);
  if (!e && isError) return <ErrorState what="this employee" error={error} onRetry={refetch} />;
  if (!e) {
    return (
      <EmptyState icon={UserRound} action={<Button size="sm" variant="outline" onClick={() => navigate('/employees')}>Back to employees</Button>}>
        This employee does not exist. It may have been deleted.
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <Button variant="ghost" size="icon" aria-label="Back" onClick={() => openedDirectly ? navigate('/employees') : navigate(-1)}><ArrowLeft size={16} /></Button>
        <Avatar className="w-12 h-12 rounded-xl"><AvatarFallback className="text-base font-semibold text-blue-300 rounded-xl bg-primary/25">{`${e.firstName[0] ?? ''}${e.lastName[0] ?? ''}`.toUpperCase()}</AvatarFallback></Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3"><h1 className="text-lg font-semibold truncate text-foreground">{e.name}</h1><EmployeeStatus status={e.status} isActive={e.isActive} /></div>
          <p className="text-sm text-muted-foreground mt-0.5">{[e.position, e.department].filter(Boolean).join(', ') || 'No position yet'}</p>
        </div>
        {canEditPeople && <div className="flex gap-2">
          <Button size="sm" onClick={() => setEditing(true)}>Edit</Button>
          <Button size="sm" variant="outline" className="text-red-400" onClick={() => setDeleting(true)}>Delete</Button>
        </div>}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <Panel title="Work" icon={Briefcase}>
          <Row name="Department" value={e.department} /><Row name="Position" value={e.position} /><Row name="Level" value={e.role} capital />
        </Panel>
        <Panel title="Contact" icon={Mail}><Row name="Email" value={e.email} /></Panel>
        <Panel title="Employment" icon={CalendarDays}>
          <Row name="Hired" value={day(e.hireDate)} /><Row name="With us for" value={since(e.hireDate, e.terminationDate)} />{e.terminationDate && <Row name="Last day" value={day(e.terminationDate)} />}
        </Panel>
        {seesPay && <Panel title="Pay" icon={Wallet}>
          <Row name="Type" value={e.salaryType?.replace('_', '-') ?? null} capital /><Row name="Rate" value={money(e.salaryRate)} /><Row name="Commission" value={e.commissionRate != null ? `${e.commissionRate}%` : null} />
        </Panel>}
        {/* HR may not load PCs, so these only exist for the roles that may */}
        {pages.includes('machines') && <Workstation employee={e} />}
        {isAdmin && <Account employee={e} />}
        {e.notes && <Panel title="Notes" icon={StickyNote}><p className="text-sm whitespace-pre-wrap break-words text-foreground">{e.notes}</p></Panel>}
      </div>

      {editing && <EmployeeDialog employee={e} onClose={() => setEditing(false)} />}
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} title={`Delete ${e.name}?`} action="Delete"
        onConfirm={async () => { await remove.mutateAsync(e.id); toast.success(`${e.name} deleted`); navigate('/employees', { replace: true }); }}>
        Their PC becomes unassigned. This cannot be undone. If they only left the company, set them to inactive instead.
      </ConfirmDialog>
    </div>
  );
}

function Workstation({ employee }: { employee: Employee }) {
  const { data: machines = [], isLoading } = useMachines();
  const { data: items = [] } = useInventory();
  const pcs = machines.filter((m) => m.assignedEmployeeId === employee.id);
  return (
    <Panel title="Workstation" icon={Monitor}>
      {pcs.length === 0 ? <p className="text-sm text-muted-foreground">{isLoading ? 'Loading…' : 'No PC yet. Give them one on the page of a PC, under "Used by".'}</p> : pcs.map((pc) => {
        const here = items.filter((i) => i.assignedMachineId === pc.id);
        return (
          <div key={pc.id} className="space-y-2.5">
            <Row name="PC" value={<Link to={`/machines/${pc.id}`} className="text-blue-400 hover:underline">{pc.hostname}</Link>} />
            <Row name="Status" value={pc.status} />
            <Row name="Items" value={here.length ? here.map((i) => i.name).join(', ') : null} />
          </div>
        );
      })}
    </Panel>
  );
}

function Account({ employee }: { employee: Employee }) {
  const { data: users, isLoading } = useUsers();
  const [creating, setCreating] = useState(false);
  const user = users?.find((u) => u.employeeId === employee.id);
  return (
    <Panel title="Account" icon={KeyRound}>
      {user ? <><Row name="Username" value={user.username} /><Row name="Role" value={ROLE_NAMES[user.role]} /><Row name="Can sign in" value={user.isActive ? 'Yes' : 'No, deactivated'} /></> : (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{isLoading ? 'Loading…' : 'This person cannot sign in.'}</p>
          {users && employee.isActive && <Button size="sm" variant="outline" onClick={() => setCreating(true)}>Create account</Button>}
        </div>
      )}
      {creating && <CreateUserDialog employeeId={employee.id} onClose={() => setCreating(false)} />}
    </Panel>
  );
}

function Panel({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section className="p-5 rounded-2xl bg-card ring-1 ring-foreground/10">
      <h2 className="flex items-center gap-2 mb-3 text-xs font-semibold tracking-wider uppercase text-muted-foreground"><Icon size={14} />{title}</h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

function Row({ name, value, capital }: { name: string; value: ReactNode; capital?: boolean }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground shrink-0">{name}</span>
      <span className={`min-w-0 text-right break-words text-foreground ${capital ? 'capitalize' : ''}`}>{value || '—'}</span>
    </div>
  );
}

// Dates come without a time. Read as local, or they move a day in some time zones
const local = (date: string) => new Date(`${date.split('T')[0]}T00:00`);
const day = (date: string | null) => date && local(date).toLocaleDateString(undefined, { dateStyle: 'long' });
const money = (n: number | null) => n != null ? n.toLocaleString(undefined, { minimumFractionDigits: 2 }) : null;
function since(from: string | null, to: string | null) {
  if (!from) return null;
  const months = Math.max(0, Math.floor(((to ? local(to) : new Date()).getTime() - local(from).getTime()) / 2_629_800_000));
  const years = Math.floor(months / 12);
  return [years && `${years} year${years > 1 ? 's' : ''}`, `${months % 12} month${months % 12 === 1 ? '' : 's'}`].filter(Boolean).join(', ');
}
