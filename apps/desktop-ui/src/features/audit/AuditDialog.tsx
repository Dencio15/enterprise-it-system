import { Link } from 'react-router-dom';
import type { AuditLogDto } from '@enterprise-it/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { detailPairs, words } from './auditText';

const TYPES: Record<string, string> = { AppTask: 'Task', Machine: 'PC', CanvasLayout: 'Floor plan', Inventory: 'Inventory item', UserSettings: 'Settings' };

export function AuditDialog({ entry, onClose }: { entry: AuditLogDto; onClose: () => void }) {
  const changed = detailPairs(entry.details).filter(([, value]) => value);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{words(entry.action)}</DialogTitle>
          <DialogDescription>{new Date(entry.performedAt).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' })}</DialogDescription>
        </DialogHeader>
        <dl className="text-sm divide-y divide-slate-700/60">
          <Row name="Done by">{entry.username ?? 'System, no person'}</Row>
          {entry.entityType && <Row name="Changed">{TYPES[entry.entityType] ?? words(entry.entityType)}</Row>}
          {changed.map(([name, value], i) => <Row key={i} name={name ? words(name) : 'Note'}>{value}</Row>)}
          {entry.entityId && <Row name="ID"><span className="font-mono text-xs text-slate-400">{entry.entityId}</span></Row>}
          <Row name="Log number">{entry.id}</Row>
        </dl>
        <DialogFooter>
          {entry.entityType === 'Machine' && entry.entityId && entry.action !== 'Machine.Deleted' && (
            <Button asChild variant="outline" size="sm"><Link to={`/machines/${entry.entityId}`}>Open this PC</Link></Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2.5">
      <dt className="text-slate-400 shrink-0">{name}</dt>
      <dd className="min-w-0 text-right break-words text-slate-100">{children}</dd>
    </div>
  );
}
