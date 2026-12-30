import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Power, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';
import { RemoteAccess } from './RemoteAccess';

const ACTIONS = {
  restart:  { label: 'Restart',   icon: RotateCw },
  shutdown: { label: 'Shut down', icon: Power },
} as const;
type Action = keyof typeof ACTIONS;

export function MachineActions({ machineId, hostname, online }: { machineId: string; hostname: string; online: boolean }) {
  const [action, setAction] = useState<Action | null>(null);
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();

  async function confirm() {
    await request(`/api/machines/${machineId}/tasks`, { method: 'POST', body: JSON.stringify({ action, payload: null }) }, token);
    toast.success(`${ACTIONS[action!].label} sent to ${hostname}`);
    qc.invalidateQueries({ queryKey: ['tasks'] });
  }

  return (
    <div className="flex items-center gap-2">
      {!online && <span className="text-xs text-muted-foreground">Only works while online</span>}
      <RemoteAccess machineId={machineId} hostname={hostname} online={online} />
      {(Object.keys(ACTIONS) as Action[]).map((key) => {
        const { label, icon: Icon } = ACTIONS[key];
        return (
          <Button key={key} variant="outline" size="sm" disabled={!online} onClick={() => setAction(key)}>
            <Icon size={13} /> {label}
          </Button>
        );
      })}

      <ConfirmDialog open={!!action} onClose={() => setAction(null)} title={`${action && ACTIONS[action].label} ${hostname}?`} action={action ? ACTIONS[action].label : ''} onConfirm={confirm}>
        This happens about 10 seconds after the PC gets the command. Anyone using it can lose unsaved work.
        {action === 'shutdown' && ' You cannot turn it back on from here.'}
      </ConfirmDialog>
    </div>
  );
}
