import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, RefreshCw, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { Employee } from '@enterprise-it/shared';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CsvTools } from '@/components/csv/CsvTools';
import { PageHeader, SearchBox, TableCard, TH, useOpenFromLink } from '@/components/ListPage';
import { EmptyState, ErrorState, LoadingState } from '@/components/PageState';
import { Pagination, usePages } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmployeeDialog } from '@/features/employees/EmployeeDialog';
import { EmployeeStatus } from '@/features/employees/EmployeeStatus';
import { useCreateEmployee, useDeleteEmployee, useEmployees } from '@/features/employees/useEmployees';
import { usePermissions } from '@/lib/permissions';

const CSV_COLUMNS = ['firstName', 'lastName', 'email', 'position', 'department', 'role', 'status', 'hireDate', 'notes'];

type SortCol = 'name' | 'department' | 'email' | 'status';

// ─── Page ─────────────────────────────────────────────────────────────────────

export function EmployeesPage() {
  const { data: employees, isLoading, isLoadingError: isError, error, refetch, isFetching } = useEmployees();
  const create = useCreateEmployee();
  const remove = useDeleteEmployee();
  const { canEditPeople: canEdit } = usePermissions();

  const [dialog, setDialog] = useState<Employee | 'new' | null>(null);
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
      (e.position ?? '').toLowerCase().includes(q) ||
      (e.email ?? '').toLowerCase().includes(q) ||
      (e.status ?? '').toLowerCase().includes(q),
    );
    return [...base].sort((a, b) => {
      const av = (sortCol === 'name' ? a.name : (a[sortCol as keyof Employee] ?? '')).toString().toLowerCase();
      const bv = (sortCol === 'name' ? b.name : (b[sortCol as keyof Employee] ?? '')).toString().toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [employees, search, sortCol, sortAsc]);

  const { rows, pager } = usePages(filtered, `${search}|${sortCol}|${sortAsc}`);

  useOpenFromLink(() => { if (canEdit) setDialog('new'); });

  async function handleDelete() {
    if (!deleteTarget) return;
    await remove.mutateAsync(deleteTarget.id);
    toast.success(`Employee "${deleteTarget.name}" deleted`);
  }

  return (
    <div>
      {/* Header */}
      <PageHeader title="Employees" description="The people in your company and their details">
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
          {canEdit && <Button size="sm" onClick={() => setDialog('new')}>
            <Plus size={13} /> Add employee
          </Button>}
      </PageHeader>

      {/* Search */}
      {(employees?.length ?? 0) > 0 && (
        <div className="mb-4"><SearchBox value={search} onChange={setSearch} placeholder="Search employees…" label="Search employees" /></div>
      )}

      {isLoading && <LoadingState what="employees" />}
      {isError && <ErrorState what="employees" error={error} onRetry={refetch} />}
      {!isLoading && !isError && (employees?.length ?? 0) === 0 && (
        <EmptyState icon={Users} action={canEdit && <Button size="sm" variant="outline" onClick={() => setDialog('new')}><Plus size={13} /> Add the first one</Button>}>
          No employees yet.
        </EmptyState>
      )}

      {/* Table */}
      {!isLoading && !isError && (employees?.length ?? 0) > 0 && (
        <>
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <SortTh width="w-[20%]" label="Name" col="name"       active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className={`${TH} w-[15%]`}>Position</TableHead>
                <SortTh width="w-[15%]" label="Department" col="department" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh width="w-[24%]" label="Email" col="email"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh width="w-[12%]" label="Status" col="status"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className={`${TH} w-[14%] text-right`}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No matches for "{search}"
                  </TableCell>
                </TableRow>
              ) : rows.map((e) => (
                <TableRow key={e.id} className="relative">
                  <TableCell className="px-4 py-3">
                    {/* The link covers the row, so the whole row opens the person */}
                    <Link to={`/employees/${e.id}`} className="font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">{e.name}</Link>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">{e.position ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{e.department ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">{e.email}</TableCell>
                  <TableCell className="px-4 py-3">
                    <EmployeeStatus status={e.status} isActive={e.isActive} />
                  </TableCell>
                  <TableCell className="relative z-10 px-4 py-3 text-right">
                    {canEdit && <div className="flex items-center justify-end gap-1">
                      <Button variant="outline" size="xs" aria-label={`Edit ${e.name}`} onClick={() => setDialog(e)}>Edit</Button>
                      <Button variant="ghost" size="xs" className="text-red-400 hover:text-red-300" aria-label={`Delete ${e.name}`} onClick={() => setDeleteTarget(e)}>Delete</Button>
                    </div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
        <Pagination {...pager} />
        </>
      )}

      {dialog && <EmployeeDialog employee={dialog === 'new' ? null : dialog} onClose={() => setDialog(null)} />}
      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} action="Delete" onConfirm={handleDelete}>
        Their PC becomes unassigned. This cannot be undone. If they only left the company, set them to inactive instead.
      </ConfirmDialog>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SortTh({ width, label, col, active, asc, onSort }: { width: string; label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead
      className={`${width} px-4 py-3 text-xs uppercase tracking-wider cursor-pointer select-none hover:text-foreground transition-colors`}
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
