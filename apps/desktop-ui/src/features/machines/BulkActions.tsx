import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Power, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import type { Machine } from '@enterprise-it/shared';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

const LABEL = { restart: 'Restart', shutdown: 'Shut down' } as const;

export function BulkActions({ selected, onDone }: { selected: Machine[]; onDone: () => void }) {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  const [action, setAction] = useState<keyof typeof LABEL | null>(null);
  const online = selected.filter((m) => m.status === 'Online');

  async function run() {
    const results = await Promise.allSettled(online.map((m) =>
      request(`/api/machines/${m.id}/tasks`, { method: 'POST', body: JSON.stringify({ action, payload: null }) }, token)));
    const failed = online.filter((_, i) => results[i].status === 'rejected').map((m) => m.hostname);
    if (failed.length < online.length) toast.success(`${LABEL[action!]} sent to ${online.length - failed.length} PCs`);
    if (failed.length) toast.error(`Not sent to ${failed.join(', ')}`);
    qc.invalidateQueries({ queryKey: ['tasks'] });
    onDone();
  }

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card ring-1 ring-foreground/10">
      <span className="text-sm">{selected.length} selected{online.length < selected.length && `, ${online.length} online`}</span>
      <Button variant="outline" size="sm" disabled={online.length === 0} onClick={() => setAction('restart')}><RotateCw size={13} /> Restart</Button>
      <Button variant="outline" size="sm" disabled={online.length === 0} onClick={() => setAction('shutdown')}><Power size={13} /> Shut down</Button>
      <Button variant="ghost" size="sm" onClick={onDone}>Clear</Button>

      <ConfirmDialog open={!!action} onClose={() => setAction(null)} title={`${action && LABEL[action]} ${online.length} PCs?`} action={action ? LABEL[action] : ''} onConfirm={run}>
        Anyone using them can lose unsaved work. {online.slice(0, 8).map((m) => m.hostname).join(', ')}{online.length > 8 && ` and ${online.length - 8} more`}
      </ConfirmDialog>
    </div>
  );
}
