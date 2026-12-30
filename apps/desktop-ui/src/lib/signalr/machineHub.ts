import { useEffect, useRef } from 'react';
import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import type { Machine, MachineStatusChangedPayload, MetricsUpdatedPayload, TaskCompletedPayload } from '@enterprise-it/shared';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import { useMachineStore } from '@/store/machineStore';
import { API_BASE } from '@/lib/api-client';

export function useMachineHub(enabled: boolean) {
  const token = useAuthStore((s) => s.token);
  const { setMachineStatus, setMachineMetrics, setHubConnection } = useMachineStore();
  const qc = useQueryClient();
  const connectionRef = useRef<ReturnType<HubConnectionBuilder['build']> | null>(null);

  useEffect(() => {
    if (!token || !enabled) return;

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/machines`, { accessTokenFactory: () => token })
      // Keep trying for as long as the app is open: 2, 4, 8 ... at most every 30 seconds
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (r) => Math.min(30_000, 2000 * 2 ** r.previousRetryCount) })
      .build();

    connectionRef.current = connection;

    connection.on('MachineStatusChanged', (payload: MachineStatusChangedPayload) => {
      if (connectionRef.current !== connection) return;
      setMachineStatus(payload.machineId, payload.status);
      qc.setQueryData<Machine[]>(['machines'], (list) => list?.map((m) =>
        m.id === payload.machineId ? {
          ...m, status: payload.status, hostname: payload.hostname ?? m.hostname,
          lastSeenAt: payload.lastSeenAt ?? m.lastSeenAt,
        } : m));
      if (payload.inventoryChanged || payload.hostname && !qc.getQueryData<Machine[]>(['machines'])?.some(m => m.id === payload.machineId))
        void qc.invalidateQueries({ queryKey: ['machines'], exact: true });
    });

    connection.on('MetricsUpdated', (payload: MetricsUpdatedPayload) => {
      if (connectionRef.current === connection) setMachineMetrics(payload.machineId, payload);
    });

    connection.on('TaskCompleted', (payload: TaskCompletedPayload) => {
      const ok = payload.status === 'Completed';
      const label = `${payload.action} ${ok ? 'succeeded' : 'failed'}`;
      if (ok) toast.success(label, { description: payload.output ?? undefined });
      else    toast.error(label,   { description: payload.output ?? undefined });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['canvas'] });
    });

    // The server forgets which PCs we follow when the connection breaks. Null and back makes every page follow again.
    connection.onreconnecting(() => setHubConnection(null));
    connection.onreconnected(() => { setHubConnection(connection); qc.invalidateQueries(); });

    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    const start = (wait = 2000) => {
      connection.start()
        .then(() => {
          if (stopped) return;
          setHubConnection(connection);
          // Not the first try: pages opened meanwhile show an error
          if (wait > 2000) qc.invalidateQueries();
        })
        .catch(() => { if (!stopped) retry = setTimeout(() => start(Math.min(30_000, wait * 2)), wait); });
    };
    start();

    return () => {
      stopped = true;
      connectionRef.current = null;
      clearTimeout(retry);
      setHubConnection(null);
      if (connection.state !== HubConnectionState.Disconnected) {
        connection.stop();
      }
    };
  }, [token, enabled, setMachineStatus, setMachineMetrics, setHubConnection, qc]);
}
