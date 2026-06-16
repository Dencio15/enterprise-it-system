import { useState, useMemo, useEffect } from 'react';
import {
  FileCheck, Plus, Pencil, Trash2, RefreshCw, Send,
  CheckCircle2, XCircle, ChevronDown, ChevronUp, FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import type { FormDto, FormStatus } from '@enterprise-it/shared';
import {
  useForms, useCreateForm, useUpdateForm, useSubmitForm,
  useApproveForm, useRejectForm, useDeleteForm, useFormPdf,
} from '@/features/forms/useForms';
import { useEmployees } from '@/features/employees/useEmployees';
import { FormComposer } from '@/features/forms/FormComposer';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// ─── Constants ────────────────────────────────────────────────────────────────

type SortCol = 'title' | 'type' | 'status' | 'createdAt';

const STATUS_LABELS: Record<FormStatus, string> = {
  Draft: 'Draft',
  PendingApproval: 'Pending Approval',
  Approved: 'Approved',
  Rejected: 'Rejected',
  Completed: 'Completed',
};

const STATUS_COLORS: Record<FormStatus, string> = {
  Draft: 'bg-muted text-muted-foreground border-border',
  PendingApproval: 'bg-amber-900/40 text-amber-400 border border-amber-700/40',
  Approved: 'bg-emerald-900/40 text-emerald-400 border border-emerald-700/40',
  Rejected: 'bg-red-900/40 text-red-400 border border-red-700/40',
  Completed: 'bg-blue-900/40 text-blue-400 border border-blue-700/40',
};

const TYPE_LABELS: Record<string, string> = {
  hardware_request: 'Hardware Request',
  software_request: 'Software Request',
  leave_request: 'Leave Request',
  custom: 'Custom',
};

const ALL_STATUSES: Array<FormStatus | 'All'> = ['All', 'Draft', 'PendingApproval', 'Approved', 'Rejected', 'Completed'];

// ─── Page ─────────────────────────────────────────────────────────────────────

export function FormsPage() {
  const { data: forms, isLoading, isError, refetch, isFetching } = useForms();
  const { data: employees = [] } = useEmployees();
  const create  = useCreateForm();
  const update  = useUpdateForm();
  const submit  = useSubmitForm();
  const approve = useApproveForm();
  const reject  = useRejectForm();
  const remove  = useDeleteForm();
  const pdfMut  = useFormPdf();

  // Composer state
  const [composing, setComposing] = useState<'new' | FormDto | null>(null);

  // List state
  const [statusFilter, setStatusFilter] = useState<FormStatus | 'All'>('All');
  const [sortCol, setSortCol] = useState<SortCol>('createdAt');
  const [sortAsc, setSortAsc] = useState(false);

  // Action modal
  const [actionModal, setActionModal] = useState<{ type: 'approve' | 'reject' | 'delete'; form: FormDto } | null>(null);
  const [actionNote, setActionNote] = useState('');

  // PDF viewer
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Revoke object URL on unmount / close
  useEffect(() => {
    return () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); };
  }, [pdfUrl]);

  const filtered = useMemo(() => {
    const base = (forms ?? []).filter((f) => statusFilter === 'All' || f.status === statusFilter);
    return [...base].sort((a, b) => {
      const av = (a[sortCol] ?? '').toString().toLowerCase();
      const bv = (b[sortCol] ?? '').toString().toLowerCase();
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [forms, statusFilter, sortCol, sortAsc]);

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc((v) => !v);
    else { setSortCol(col); setSortAsc(true); }
  }

  async function handleComposerSave(data: { type: string; title: string; payload: string; employeeId: string | null }) {
    try {
      if (composing === 'new') {
        await create.mutateAsync(data);
        toast.success('Form saved as Draft');
      } else if (composing) {
        await update.mutateAsync({ id: composing.id, ...data });
        toast.success('Form updated');
      }
      setComposing(null);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? tryExtractError(e.message) : 'Save failed.');
    }
  }

  async function handleSubmit(form: FormDto) {
    if (!form.employeeId) {
      toast.error('Please open the form and select an employee in the "To" field before submitting.');
      return;
    }
    try {
      await submit.mutateAsync(form.id);
      toast.success('Submitted — approval email sent');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? tryExtractError(e.message) : 'Submit failed.');
    }
  }

  async function handleAction() {
    if (!actionModal) return;
    try {
      if (actionModal.type === 'approve') {
        await approve.mutateAsync({ id: actionModal.form.id, note: actionNote || null });
        toast.success('Form approved');
      } else if (actionModal.type === 'reject') {
        await reject.mutateAsync({ id: actionModal.form.id, note: actionNote || null });
        toast.success('Form rejected');
      } else {
        await remove.mutateAsync(actionModal.form.id);
        toast.success('Draft deleted');
      }
      setActionModal(null);
      setActionNote('');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? tryExtractError(e.message) : 'Action failed.');
    }
  }

  async function handleViewPdf(form: FormDto) {
    try {
      const url = await pdfMut.mutateAsync(form.id);
      setPdfUrl(url);
    } catch {
      toast.error('Failed to generate PDF');
    }
  }

  const actionBusy = approve.isPending || reject.isPending || remove.isPending;

  // ── Composer view ──────────────────────────────────────────────────────────
  if (composing !== null) {
    return (
      <div className="h-full flex flex-col">
        <FormComposer
          employees={employees}
          editing={composing === 'new' ? null : composing}
          isSaving={create.isPending || update.isPending}
          onSave={handleComposerSave}
          onCancel={() => setComposing(null)}
        />
      </div>
    );
  }

  // ── List view ──────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Forms &amp; Approvals</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{filtered.length} / {forms?.length ?? 0} forms</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}
            className="flex items-center gap-2 text-xs">
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button size="sm" onClick={() => setComposing('new')}
            className="flex items-center gap-2 text-xs bg-blue-600 hover:bg-blue-500 text-white">
            <Plus size={13} /> New Form
          </Button>
        </div>
      </div>

      {/* Status tabs */}
      <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as FormStatus | 'All')} className="mb-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-transparent p-0">
          {ALL_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}
              className="text-xs px-3 py-1 h-auto rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">
              {s === 'All' ? 'All' : STATUS_LABELS[s as FormStatus]}
              {s !== 'All' && (
                <span className="ml-1.5 text-muted-foreground">
                  {(forms ?? []).filter((f) => f.status === s).length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Loading / error / empty */}
      {isLoading && (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <RefreshCw size={18} className="animate-spin mr-2" /> Loading…
        </div>
      )}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
          <FileCheck size={32} className="text-muted-foreground/40" />
          <p className="text-sm">Failed to load forms.</p>
        </div>
      )}
      {!isLoading && !isError && (forms?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-muted-foreground">
          <FileCheck size={32} className="text-muted-foreground/40" />
          <p className="text-sm">No forms yet.</p>
          <button onClick={() => setComposing('new')} className="text-xs text-blue-400 hover:text-blue-300 underline">
            Create the first one
          </button>
        </div>
      )}

      {/* Table */}
      {!isLoading && !isError && (forms?.length ?? 0) > 0 && (
        <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow className="border-b border text-left">
                <SortTh label="Title"   col="title"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Type"    col="type"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Status"  col="status"    active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider">Employee</TableHead>
                <SortTh label="Created" col="createdAt" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <TableHead className="px-4 py-3 text-xs uppercase tracking-wider text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No forms match the selected filter.
                  </TableCell>
                </TableRow>
              ) : filtered.map((form) => (
                <TableRow key={form.id} className="border-b border last:border-0 hover:bg-muted transition-colors">
                  <TableCell className="px-4 py-3">
                    <span className="text-foreground font-medium">{form.title}</span>
                    {form.approvedByName && (
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        Approved by <span className="signature-font text-emerald-400 text-sm">{form.approvedByName}</span>
                      </p>
                    )}
                    {form.approvalNote && !form.approvedByName && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-xs">Note: {form.approvalNote}</p>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground text-xs">
                    {TYPE_LABELS[form.type] ?? form.type}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge className={cn('rounded-full h-auto border text-xs px-2 py-0.5', STATUS_COLORS[form.status])}>
                      {STATUS_LABELS[form.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground text-xs">
                    {form.employeeName ?? '—'}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground text-xs">
                    {new Date(form.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {/* View PDF — available for any non-Draft form */}
                      {form.status !== 'Draft' && (
                        <ActionBtn
                          icon={pdfMut.isPending ? <RefreshCw size={13} className="animate-spin" /> : <FileText size={13} />}
                          title="View PDF"
                          onClick={() => handleViewPdf(form)}
                          className="hover:text-blue-400 hover:bg-blue-500/10"
                        />
                      )}
                      {form.status === 'Draft' && (
                        <>
                          <ActionBtn icon={<Pencil size={13} />} title="Edit" onClick={() => setComposing(form)} />
                          <ActionBtn
                            icon={<Send size={13} />}
                            title={form.employeeId ? 'Submit for Approval' : 'Select an employee first'}
                            onClick={() => handleSubmit(form)}
                            className={form.employeeId ? 'hover:text-amber-400 hover:bg-amber-500/10' : 'opacity-40 cursor-not-allowed'}
                          />
                          <ActionBtn
                            icon={<Trash2 size={13} />}
                            title="Delete"
                            onClick={() => { setActionModal({ type: 'delete', form }); setActionNote(''); }}
                            className="hover:text-red-400 hover:bg-red-500/10"
                          />
                        </>
                      )}
                      {form.status === 'PendingApproval' && (
                        <>
                          <ActionBtn
                            icon={<CheckCircle2 size={13} />}
                            title="Approve"
                            onClick={() => { setActionModal({ type: 'approve', form }); setActionNote(''); }}
                            className="hover:text-emerald-400 hover:bg-emerald-500/10"
                          />
                          <ActionBtn
                            icon={<XCircle size={13} />}
                            title="Reject"
                            onClick={() => { setActionModal({ type: 'reject', form }); setActionNote(''); }}
                            className="hover:text-red-400 hover:bg-red-500/10"
                          />
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Approve / Reject / Delete modal */}
      <Dialog open={!!actionModal} onOpenChange={(open) => { if (!open) { setActionModal(null); setActionNote(''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionModal?.type === 'approve' ? 'Approve Form' :
               actionModal?.type === 'reject'  ? 'Reject Form'  : 'Delete Form'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {actionModal?.type === 'delete' ? (
              <p className="text-sm text-muted-foreground">
                Delete <span className="font-semibold text-foreground">"{actionModal.form.title}"</span>? This cannot be undone.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {actionModal?.type === 'approve' ? 'Approve' : 'Reject'}{' '}
                  <span className="font-semibold text-foreground">"{actionModal?.form.title}"</span>?
                </p>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Note (optional)</label>
                  <Textarea
                    className="resize-none"
                    rows={3}
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder="Add a note for the requester…"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => { setActionModal(null); setActionNote(''); }}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleAction}
              disabled={actionBusy}
              className={actionModal?.type === 'approve'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-red-600 hover:bg-red-500 text-white'}
            >
              {actionBusy
                ? 'Processing…'
                : actionModal?.type === 'approve'
                  ? 'Approve'
                  : actionModal?.type === 'reject'
                    ? 'Reject'
                    : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PDF Viewer Dialog */}
      <Dialog open={!!pdfUrl} onOpenChange={(open) => {
        if (!open && pdfUrl) { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }
      }}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4 pb-2 shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <FileText size={14} className="text-blue-400" /> Form Preview
            </DialogTitle>
          </DialogHeader>
          <iframe src={pdfUrl ?? ''} className="flex-1 w-full rounded-b-xl" title="Form PDF" />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ActionBtn({ icon, title, onClick, className = '' }: { icon: React.ReactNode; title: string; onClick: () => void; className?: string }) {
  return (
    <Button variant="ghost" size="icon" title={title} onClick={onClick}
      className={cn('h-7 w-7 text-muted-foreground', className)}>
      {icon}
    </Button>
  );
}

function SortTh({ label, col, active, asc, onSort }: { label: string; col: SortCol; active: SortCol; asc: boolean; onSort: (c: SortCol) => void }) {
  const isActive = col === active;
  return (
    <TableHead
      className="cursor-pointer select-none px-4 py-3 text-xs uppercase tracking-wider hover:text-foreground transition-colors"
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

function tryExtractError(msg: string): string {
  try { const p = JSON.parse(msg); return p?.error ?? msg; } catch { return msg; }
}
