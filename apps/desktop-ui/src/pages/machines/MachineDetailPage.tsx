import type { ElementType } from 'react';
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Monitor, Cpu, MemoryStick, HardDrive, ArrowUp, ArrowDown,
  RefreshCw, CheckCircle, XCircle, ClipboardList, Tag, X, Plus, User, Clock,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useMachines } from '@/features/machines/useMachines';
import { useMachineUpdate } from '@/features/machines/useMachineUpdate';
import { useMachineTasks, useUpdateTaskStatus } from '@/features/tasks/useTasks';
import { useMachineMetrics } from '@/features/machines/useMachineMetrics';
import { useMachineStore } from '@/store/machineStore';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { TaskDto } from '@enterprise-it/shared';

// ─── Page ─────────────────────────────────────────────────────────────────────

export function MachineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: machines = [] } = useMachines();
  const { data: tasksData, isLoading: tasksLoading } = useMachineTasks(id, 1, 30);
  const tasks = tasksData?.items ?? [];
  const liveMetrics = useMachineStore((s) => id ? s.liveMetrics[id] : undefined);
  const liveStatus  = useMachineStore((s) => id ? s.liveStatus[id] : undefined);
  const machineUpdate = useMachineUpdate();

  const { data: metrics = [] } = useMachineMetrics(id, 60);
  const [selectedTask, setSelectedTask] = useState<TaskDto | null>(null);
  const [editNotes, setEditNotes] = useState(false);
  const [notesValue, setNotesValue] = useState('');
  const [editTags, setEditTags] = useState(false);
  const [tagsValue, setTagsValue] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');

  const machine = machines.find((m) => m.id === id);

  if (!machine) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <Monitor size={32} className="opacity-30" />
        <p className="text-sm">Machine not found.</p>
        <Button variant="link" size="sm" onClick={() => navigate('/machines')}>Back to Machines</Button>
      </div>
    );
  }

  const status = liveStatus ?? machine.status;
  const cpu  = liveMetrics?.cpuPct  ?? null;
  const ram  = liveMetrics?.ramPct  ?? null;
  const disk = liveMetrics?.diskGb  ?? null;
  const up   = liveMetrics?.netUp   ?? null;
  const down = liveMetrics?.netDown ?? null;

  const statusBadge = status === 'Online'  ? 'border-emerald-700/30 bg-emerald-900/30 text-emerald-400'
                    : status === 'Pending' ? 'border-amber-700/30 bg-amber-900/30 text-amber-400'
                    :                        'border-border bg-muted text-muted-foreground';
  const statusDot   = status === 'Online'  ? 'bg-emerald-400 animate-pulse'
                    : status === 'Pending' ? 'bg-amber-400'
                    :                        'bg-muted-foreground';

  return (
    <div className="space-y-4">

      {/* ── Identity panel ───────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground shrink-0 -ml-1" onClick={() => navigate('/machines')}>
          <ArrowLeft size={14} /> Machines
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-lg font-semibold text-foreground truncate">{machine.hostname}</h1>
            <span className={cn('flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full border shrink-0', statusBadge)}>
              <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', statusDot)} />
              {status}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground flex-wrap">
            {machine.ipAddress && <span className="font-mono">{machine.ipAddress}</span>}
            {machine.ipAddress && machine.macAddress && <span>·</span>}
            <span className="font-mono">{machine.macAddress}</span>
          </div>
          <div className="flex items-center gap-4 mt-1.5 flex-wrap">
            {machine.assignedEmployeeName && (
              <button
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => machine.assignedEmployeeId && navigate(`/employees/${machine.assignedEmployeeId}`)}
              >
                <User size={11} /> {machine.assignedEmployeeName}
              </button>
            )}
            {machine.os && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Monitor size={11} /> {machine.os.split(' ').slice(0, 3).join(' ')}
              </span>
            )}
            {machine.lastSeenAt && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock size={11} /> {formatRelative(machine.lastSeenAt)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Main layout ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">

        {/* Main column */}
        <div className="lg:col-span-2 space-y-4">

          {/* Live Metrics */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Live Metrics</h2>
                {liveMetrics
                  ? <span className="flex items-center gap-1.5 text-[10px] text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live</span>
                  : <span className="text-[10px] text-muted-foreground/50">Waiting for agent…</span>}
              </div>
              <div className="grid grid-cols-3 gap-2 mb-2">
                <MetricCard icon={Cpu}         label="CPU"  value={cpu  != null ? `${cpu}%`    : '—'} pct={cpu}  color={gaugeColor(cpu)}  />
                <MetricCard icon={MemoryStick} label="RAM"  value={ram  != null ? `${ram}%`    : '—'} pct={ram}  color={gaugeColor(ram)}  />
                <MetricCard icon={HardDrive}   label="Disk" value={disk != null ? `${disk} GB` : '—'} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <MetricCard icon={ArrowUp}   label="Upload"   value={up   != null ? `${up} kb/s`   : '—'} />
                <MetricCard icon={ArrowDown} label="Download" value={down != null ? `${down} kb/s` : '—'} />
              </div>
            </CardContent>
          </Card>

          {/* Metrics History */}
          <Card>
            <CardContent className="pt-4">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Metrics History</h2>
              {metrics.length < 2 ? (
                <div className="flex items-center justify-center h-20 text-xs text-muted-foreground/50">
                  No history yet — collecting data…
                </div>
              ) : (
                <MetricsSparkline metrics={metrics} />
              )}
            </CardContent>
          </Card>

          {/* Task History */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList size={13} className="text-muted-foreground" />
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Task History</h2>
                {tasks.length > 0 && (
                  <span className="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">{tasks.length}</span>
                )}
              </div>
              {tasksLoading ? (
                <div className="flex items-center gap-2 text-muted-foreground text-xs py-3">
                  <RefreshCw size={12} className="animate-spin" /> Loading…
                </div>
              ) : tasks.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No tasks recorded for this machine.</p>
              ) : (
                <div>
                  <div className="grid grid-cols-[16px_1fr_80px_100px] gap-x-3 px-2 pb-1.5 border-b border-border">
                    <span /><span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">Action</span>
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">Status</span>
                    <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider text-right">Date</span>
                  </div>
                  <div className="space-y-px mt-1">
                    {tasks.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className="w-full grid grid-cols-[16px_1fr_80px_100px] gap-x-3 items-center text-xs py-2 px-2 rounded-lg hover:bg-muted transition-colors text-left"
                      >
                        <TaskDot status={t.status} />
                        <div className="min-w-0">
                          <span className="font-medium text-foreground capitalize">{t.action}</span>
                          {t.output && <span className="text-muted-foreground ml-2 text-[11px]"> {t.output}</span>}
                        </div>
                        <TaskBadge status={t.status} />
                        <span className="text-muted-foreground/60 text-[10px] text-right whitespace-nowrap">
                          {new Date(t.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail */}
        <div className="space-y-4">

          {/* Machine Info */}
          <Card>
            <CardContent className="pt-4 space-y-4">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Machine Info</h2>

              <section>
                <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mb-2">Identity</p>
                <div className="space-y-1.5">
                  <InfoRow label="Hostname" value={machine.hostname}    mono />
                  <InfoRow label="IP"       value={machine.ipAddress ?? '—'} mono />
                  <InfoRow label="MAC"      value={machine.macAddress}  mono />
                </div>
              </section>

              <section>
                <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mb-2">Hardware</p>
                <div className="space-y-1.5">
                  <InfoRow label="OS"  value={machine.os  ?? '—'} />
                  <InfoRow label="CPU" value={machine.cpu ?? '—'} />
                  <InfoRow label="RAM" value={machine.ramMb ? `${Math.round(machine.ramMb / 1024)} GB` : '—'} />
                </div>
              </section>

              <section>
                <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mb-2">Assignment</p>
                <div className="space-y-1.5">
                  <InfoRow label="Employee"   value={machine.assignedEmployeeName ?? 'Unassigned'} />
                  <InfoRow label="Registered" value={new Date(machine.registeredAt).toLocaleDateString()} />
                  <InfoRow label="Last Seen"  value={machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—'} />
                </div>
              </section>
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes</h2>
                <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => { setNotesValue(machine.notes ?? ''); setEditNotes(true); }}>
                  Edit
                </Button>
              </div>
              {machine.notes
                ? <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{machine.notes}</p>
                : <p className="text-xs text-muted-foreground/50 italic">No notes added.</p>}
            </CardContent>
          </Card>

          {/* Tags */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Tag size={11} /> Tags
                </h2>
                <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => { setTagsValue([...machine.tags]); setNewTag(''); setEditTags(true); }}>
                  Edit
                </Button>
              </div>
              {machine.tags.length === 0
                ? <p className="text-xs text-muted-foreground/50 italic">No tags added.</p>
                : (
                  <div className="flex flex-wrap gap-1.5">
                    {machine.tags.map((tag) => (
                      <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">{tag}</span>
                    ))}
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Notes dialog ─────────────────────────────────────────────────────── */}
      <Dialog open={editNotes} onOpenChange={(open) => { if (!open) setEditNotes(false); }}>
        <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader><DialogTitle className="text-sm font-semibold">Edit Notes</DialogTitle></DialogHeader>
          <Textarea autoFocus rows={5} className="resize-none text-xs" value={notesValue} onChange={(e) => setNotesValue(e.target.value)} placeholder="Add notes about this machine…" />
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setEditNotes(false)}>Cancel</Button>
            <Button size="sm" disabled={machineUpdate.isPending} onClick={async () => {
              if (!id) return;
              await machineUpdate.mutateAsync({ id, notes: notesValue.trim() || null, tags: machine.tags });
              toast.success('Notes saved');
              setEditNotes(false);
            }}>
              {machineUpdate.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Tags dialog ───────────────────────────────────────────────────────── */}
      <Dialog open={editTags} onOpenChange={(open) => { if (!open) setEditTags(false); }}>
        <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader><DialogTitle className="text-sm font-semibold">Edit Tags</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className={cn(
              'flex flex-wrap gap-1.5 min-h-[48px] p-2.5 rounded-lg border border-border bg-muted/20',
              tagsValue.length === 0 && 'items-center justify-center',
            )}>
              {tagsValue.length === 0
                ? <span className="text-[11px] text-muted-foreground/40">No tags yet</span>
                : tagsValue.map((tag) => (
                  <span key={tag} className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                    {tag}
                    <button onClick={() => setTagsValue((t) => t.filter((x) => x !== tag))} className="hover:text-destructive transition-colors">
                      <X size={10} />
                    </button>
                  </span>
                ))}
            </div>
            <div className="flex gap-2">
              <Input
                autoFocus
                className="text-xs h-8"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Tag name, then press Enter…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const v = newTag.trim();
                    if (v && !tagsValue.includes(v)) { setTagsValue((t) => [...t, v]); setNewTag(''); }
                  }
                }}
              />
              <Button
                variant="outline" size="sm" className="h-8 px-2 shrink-0"
                disabled={!newTag.trim() || tagsValue.includes(newTag.trim())}
                onClick={() => { const v = newTag.trim(); if (v && !tagsValue.includes(v)) { setTagsValue((t) => [...t, v]); setNewTag(''); } }}
              >
                <Plus size={12} />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setEditTags(false)}>Cancel</Button>
            <Button size="sm" disabled={machineUpdate.isPending} onClick={async () => {
              if (!id) return;
              await machineUpdate.mutateAsync({ id, notes: machine.notes ?? null, tags: tagsValue });
              toast.success('Tags saved');
              setEditTags(false);
            }}>
              {machineUpdate.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedTask && <TaskDetailDialog task={selectedTask} onClose={() => setSelectedTask(null)} />}
    </div>
  );
}

// ─── TaskDetailDialog ─────────────────────────────────────────────────────────

function TaskDetailDialog({ task, onClose }: { task: TaskDto; onClose: () => void }) {
  const [output, setOutput] = useState('');
  const update = useUpdateTaskStatus();
  const isPending = task.status === 'Pending' || task.status === 'Running';

  function handleUpdate(status: 'completed' | 'failed') {
    update.mutate({ id: task.id, status, output: output || undefined }, { onSuccess: onClose });
  }

  function prettyJson(s: string) {
    try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 capitalize text-sm">
            {task.action} Task <TaskBadge status={task.status} />
          </DialogTitle>
          <DialogDescription className="text-xs">
            Created {new Date(task.createdAt).toLocaleString()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {task.payload && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Payload</p>
              <pre className="bg-muted rounded-lg p-3 text-[10px] font-mono text-foreground overflow-auto max-h-40 leading-relaxed whitespace-pre-wrap">
                {prettyJson(task.payload)}
              </pre>
            </div>
          )}
          {task.output && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Output</p>
              <div className="bg-muted rounded-lg p-3 text-[10px] font-mono text-foreground leading-relaxed">{task.output}</div>
            </div>
          )}
          {isPending && (
            <div>
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1.5">Note (optional)</label>
              <Textarea
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                rows={2}
                placeholder="e.g. completed successfully"
                className="resize-none text-xs"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          {isPending && (
            <>
              <Button size="sm" variant="outline" onClick={() => handleUpdate('failed')} disabled={update.isPending}
                className="text-red-400 border-red-700/40 hover:bg-red-900/20">
                <XCircle size={12} /> Mark Failed
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleUpdate('completed')} disabled={update.isPending}
                className="text-emerald-400 border-emerald-700/40 hover:bg-emerald-900/20">
                <CheckCircle size={12} /> Mark Complete
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function MetricCard({ icon: Icon, label, value, pct, color }: {
  icon: ElementType; label: string; value: string;
  pct?: number | null; color?: string;
}) {
  return (
    <div className="bg-muted/40 border border-border rounded-lg p-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Icon size={11} className="text-muted-foreground/60 shrink-0" />
        <span className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-base font-semibold tabular-nums leading-none min-h-[20px]" style={color ? { color } : undefined}>
        {value}
      </p>
      {pct != null && (
        <div className="h-1 bg-background/60 rounded-full overflow-hidden mt-2">
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: color }} />
        </div>
      )}
    </div>
  );
}

function MetricsSparkline({ metrics }: { metrics: Array<{ cpuPct: number | null; ramPct: number | null }> }) {
  const W = 100, H = 56, pad = 2;
  const n = metrics.length;
  const latest = metrics[metrics.length - 1];

  function toPoints(values: (number | null)[]): string {
    return values.map((v, i) => {
      if (v == null) return null;
      const x = pad + (i / (n - 1)) * (W - pad * 2);
      const y = H - pad - (v / 100) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).filter(Boolean).join(' ');
  }

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24 overflow-visible" preserveAspectRatio="none">
        {[25, 50, 75].map((y) => (
          <line key={y}
            x1={pad} y1={H - pad - (y / 100) * (H - pad * 2)}
            x2={W - pad} y2={H - pad - (y / 100) * (H - pad * 2)}
            stroke="rgba(100,116,139,0.12)" strokeWidth="0.5" />
        ))}
        <polyline points={toPoints(metrics.map((m) => m.cpuPct))}
          fill="none" stroke="#34d399" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={toPoints(metrics.map((m) => m.ramPct))}
          fill="none" stroke="#60a5fa" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <div className="flex items-center gap-4 text-[10px]">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-3 h-px bg-emerald-400 inline-block" />
          CPU {latest?.cpuPct != null ? `${latest.cpuPct}%` : '—'}
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-3 h-px bg-blue-400 inline-block" />
          RAM {latest?.ramPct != null ? `${latest.ramPct}%` : '—'}
        </span>
        <span className="ml-auto text-muted-foreground/40 text-[10px]">{n} points</span>
      </div>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className={cn('text-xs text-foreground text-right truncate', mono && 'font-mono text-[11px]')}>{value}</span>
    </div>
  );
}

function gaugeColor(pct: number | null): string {
  if (pct == null) return 'var(--muted-foreground)';
  if (pct > 80) return '#f87171';
  if (pct > 60) return '#fbbf24';
  return '#34d399';
}

function TaskDot({ status }: { status: string }) {
  const cls = status === 'Completed' ? 'bg-emerald-400' : status === 'Failed' ? 'bg-red-400' : 'bg-amber-400';
  return <span className={cn('w-1.5 h-1.5 rounded-full shrink-0 mt-0.5', cls)} />;
}

function TaskBadge({ status }: { status: string }) {
  const cls = {
    Completed: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
    Failed:    'bg-red-900/30 text-red-400 border-red-700/30',
    Running:   'bg-blue-900/30 text-blue-400 border-blue-700/30',
    Pending:   'bg-amber-900/30 text-amber-400 border-amber-700/30',
  }[status] ?? 'bg-muted text-muted-foreground border-border';
  return <span className={cn('px-1.5 py-0.5 rounded border text-[10px] shrink-0', cls)}>{status}</span>;
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(dateStr).toLocaleDateString();
}
