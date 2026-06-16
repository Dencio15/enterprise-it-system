import { useState, useMemo, useEffect } from 'react';
import {
  FileCheck, Plus, Pencil, Trash2, RefreshCw, X, Send,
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
  Draft: 'bg-slate-700/60 text-slate-300',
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
  const { data: forms, isLoading, isError, refetch } = useForms();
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
          <h1 className="text-lg font-semibold text-slate-100">Forms & Approvals</h1>
          <p className="text-sm text-slate-500 mt-0.5">{filtered.length} / {forms?.length ?? 0} forms</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-surface-raised border border-slate-700/50 hover:border-slate-600 rounded-lg transition-colors">
            <RefreshCw size={12} /> Refresh
          </button>
          <button onClick={() => setComposing('new')} className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-200 bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors">
            <Plus size={12} /> New Form
          </button>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 mb-4 flex-wrap">
        {ALL_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1 text-xs rounded-lg transition-colors ${statusFilter === s ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200 bg-surface-raised border border-slate-700/50'}`}
          >
            {s === 'All' ? 'All' : STATUS_LABELS[s as FormStatus]}
            {s !== 'All' && (
              <span className="ml-1.5 text-slate-500">{(forms ?? []).filter((f) => f.status === s).length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Loading / error / empty */}
      {isLoading && <div className="flex items-center justify-center py-20 text-slate-500"><RefreshCw size={18} className="animate-spin mr-2" /> Loading…</div>}
      {isError   && <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500"><FileCheck size={32} className="text-slate-700" /><p className="text-sm">Failed to load forms.</p></div>}
      {!isLoading && !isError && (forms?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-500">
          <FileCheck size={32} className="text-slate-700" />
          <p className="text-sm">No forms yet.</p>
          <button onClick={() => setComposing('new')} className="text-xs text-blue-400 hover:text-blue-300 underline">Create the first one</button>
        </div>
      )}

      {/* Table */}
      {!isLoading && !isError && (forms?.length ?? 0) > 0 && (
        <div className="bg-surface-raised border border-slate-700/50 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50 text-left text-xs text-slate-500 uppercase tracking-wider">
                <SortTh label="Title"   col="title"     active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Type"    col="type"      active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <SortTh label="Status"  col="status"    active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <th className="px-4 py-3">Employee</th>
                <SortTh label="Created" col="createdAt" active={sortCol} asc={sortAsc} onSort={toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">No forms match the selected filter.</td></tr>
              ) : filtered.map((form) => (
                <tr key={form.id} className="border-b border-slate-700/30 last:border-0 hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3">
                    <span className="text-slate-200 font-medium">{form.title}</span>
                    {form.approvedByName && (
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        Approved by <span className="signature-font text-emerald-400 text-sm">{form.approvedByName}</span>
                      </p>
                    )}
                    {form.approvalNote && !form.approvedByName && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">Note: {form.approvalNote}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{TYPE_LABELS[form.type] ?? form.type}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[form.status]}`}>
                      {STATUS_LABELS[form.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{form.employeeName ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{new Date(form.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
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
                          <ActionBtn icon={<Trash2 size={13} />} title="Delete" onClick={() => { setActionModal({ type: 'delete', form }); setActionNote(''); }} className="hover:text-red-400 hover:bg-red-500/10" />
                        </>
                      )}
                      {form.status === 'PendingApproval' && (
                        <>
                          <ActionBtn icon={<CheckCircle2 size={13} />} title="Approve" onClick={() => { setActionModal({ type: 'approve', form }); setActionNote(''); }} className="hover:text-emerald-400 hover:bg-emerald-500/10" />
                          <ActionBtn icon={<XCircle size={13} />} title="Reject" onClick={() => { setActionModal({ type: 'reject', form }); setActionNote(''); }} className="hover:text-red-400 hover:bg-red-500/10" />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Approve / Reject / Delete modal */}
      {actionModal && (
        <Modal
          title={actionModal.type === 'approve' ? 'Approve Form' : actionModal.type === 'reject' ? 'Reject Form' : 'Delete Form'}
          onClose={() => { setActionModal(null); setActionNote(''); }}
        >
          {actionModal.type === 'delete' ? (
            <p className="text-sm text-slate-300 mb-5">
              Delete <span className="font-semibold text-slate-100">"{actionModal.form.title}"</span>? This cannot be undone.
            </p>
          ) : (
            <>
              <p className="text-sm text-slate-300 mb-3">
                {actionModal.type === 'approve' ? 'Approve' : 'Reject'}{' '}
                <span className="font-semibold text-slate-100">"{actionModal.form.title}"</span>?
              </p>
              <div className="mb-3">
                <label className="block text-xs text-slate-400 mb-1">Note (optional)</label>
                <textarea rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} className="input-base resize-none" placeholder="Add a note for the requester…" />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 mt-5">
            <button onClick={() => { setActionModal(null); setActionNote(''); }} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">Cancel</button>
            <button
              onClick={handleAction}
              disabled={actionBusy}
              className={`px-4 py-2 text-xs text-white rounded-lg transition-colors disabled:opacity-50 ${
                actionModal.type === 'approve' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {actionBusy ? 'Processing…' : actionModal.type === 'approve' ? 'Approve' : actionModal.type === 'reject' ? 'Reject' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}

      {/* PDF Viewer Dialog */}
      {pdfUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-surface-raised border border-slate-700 rounded-xl shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-700">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <FileText size={14} className="text-blue-400" /> Form PDF
              </h2>
              <button
                onClick={() => { URL.revokeObjectURL(pdfUrl); setPdfUrl(null); }}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <iframe
              src={pdfUrl}
              className="flex-1 w-full rounded-b-xl"
              title="Form PDF"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ActionBtn({ icon, title, onClick, className = '' }: { icon: React.ReactNode; title: string; onClick: () => void; className?: string }) {
  return (
    <button title={title} onClick={onClick} className={`p-1.5 text-slate-500 hover:text-slate-200 hover:bg-slate-700/50 rounded transition-colors ${className}`}>
      {icon}
    </button>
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

function tryExtractError(msg: string): string {
  try { const p = JSON.parse(msg); return p?.error ?? msg; } catch { return msg; }
}
