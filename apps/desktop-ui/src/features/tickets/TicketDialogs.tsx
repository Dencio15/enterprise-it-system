import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { TicketDto, TicketStatus } from '@enterprise-it/shared';
import { useDiscardGuard } from '@/components/ConfirmDialog';
import { Dropdown } from '@/components/Dropdown';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CATEGORIES, useCreateTicket, useUpdateTicket } from './useTickets';

const COLORS: Record<TicketStatus, string> = {
  Open: 'bg-amber-900/30 text-amber-400 border-amber-700/30', InProgress: 'bg-blue-900/30 text-blue-400 border-blue-700/30', Resolved: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
};
export const STATUS_NAMES: Record<TicketStatus, string> = { Open: 'Open', InProgress: 'In progress', Resolved: 'Solved' };

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`inline-block px-2 py-0.5 text-xs font-medium border rounded-full ${COLORS[status]}`}>{STATUS_NAMES[status]}</span>;
}

export function NewTicketDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateTicket();
  const [category, setCategory] = useState<string>('Headset');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [error, setError] = useState('');
  const { requestClose, discardDialog } = useDiscardGuard(() => !!(title || details), onClose);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (create.isPending) return;
    setError('');
    try {
      const t = await create.mutateAsync({ title: title.trim(), details: details.trim() || null, category, urgent });
      toast.success(`Ticket #${t.number} sent to IT`);
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'The ticket could not be sent.'); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !create.isPending) requestClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New ticket</DialogTitle>
          <DialogDescription>Tell IT what is wrong. Your PC is added by itself.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ticket-category">What is it about?</Label>
            <Dropdown id="ticket-category" value={category} onChange={setCategory} options={CATEGORIES.map((c) => [c, c] as const)} /></div>
          <div className="space-y-1.5"><Label htmlFor="ticket-title">What is wrong?</Label>
            <Input id="ticket-title" autoFocus required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. No sound in my headset" /></div>
          <div className="space-y-1.5"><Label htmlFor="ticket-details">Details (optional)</Label>
            <Textarea id="ticket-details" rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="When did it start? What did you try?" className="resize-none" /></div>
          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input type="checkbox" className="mt-0.5 accent-red-500" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
            <span>I cannot work until this is fixed<span className="block text-xs text-muted-foreground">Puts it at the top of the list for IT.</span></span>
          </label>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={create.isPending} onClick={requestClose}>Cancel</Button>
            <Button type="submit" disabled={create.isPending || !title.trim()}>{create.isPending ? 'Sending…' : 'Send ticket'}</Button>
          </DialogFooter>
        </form>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}

export function TicketDialog({ ticket, canSolve, onClose }: { ticket: TicketDto; canSolve: boolean; onClose: () => void }) {
  const update = useUpdateTicket();
  const [resolution, setResolution] = useState('');
  const [error, setError] = useState('');
  const done = ticket.status === 'Resolved';
  const { requestClose, discardDialog } = useDiscardGuard(() => !!resolution.trim(), onClose);

  async function change(status: TicketStatus, message: string) {
    setError('');
    try {
      await update.mutateAsync({ id: ticket.id, status, resolution: resolution.trim() || undefined });
      toast.success(message);
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'The ticket could not be changed.'); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !update.isPending) requestClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6 leading-snug break-words">#{ticket.number} {ticket.title}</DialogTitle>
          <DialogDescription>{ticket.category} · {ticket.createdByName} · {new Date(ticket.createdAt).toLocaleString()}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <TicketStatusBadge status={ticket.status} />
          {ticket.urgent && !done && <span className="px-2 py-0.5 text-xs font-medium text-red-400 border rounded-full bg-red-900/30 border-red-700/30">Cannot work</span>}
          {ticket.assignedToName && <span className="text-xs text-muted-foreground">{done ? 'Solved by' : 'With'} {ticket.assignedToName}</span>}
          {ticket.machineHostname && (canSolve && ticket.machineId
            ? <Link to={`/machines/${ticket.machineId}`} className="ml-auto text-xs text-blue-400 hover:underline">{ticket.machineHostname}</Link>
            : <span className="ml-auto text-xs text-muted-foreground">{ticket.machineHostname}</span>)}
        </div>
        {ticket.details && <p className="p-3 text-sm whitespace-pre-wrap break-words rounded-lg bg-background/50">{ticket.details}</p>}
        {ticket.resolution && <div className="space-y-1"><p className="text-xs text-muted-foreground">How it was solved</p><p className="p-3 text-sm whitespace-pre-wrap break-words rounded-lg bg-emerald-900/20">{ticket.resolution}</p></div>}
        {canSolve && !done && (
          <div className="space-y-1.5"><Label htmlFor="ticket-resolution">How was it solved?</Label>
            <Textarea id="ticket-resolution" rows={2} maxLength={1000} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="e.g. Replaced the headset" className="resize-none" /></div>
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" disabled={update.isPending} onClick={requestClose}>Close</Button>
          {canSolve && ticket.status !== 'Open' && <Button variant="outline" disabled={update.isPending} onClick={() => change('Open', 'Ticket is open again')}>{done ? 'Open again' : 'Put back'}</Button>}
          {canSolve && ticket.status === 'Open' && <Button variant="outline" disabled={update.isPending} onClick={() => change('InProgress', 'You took this ticket')}>Take it</Button>}
          {canSolve && !done && <Button disabled={update.isPending || !resolution.trim()} onClick={() => change('Resolved', 'Ticket solved')}>Mark solved</Button>}
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
