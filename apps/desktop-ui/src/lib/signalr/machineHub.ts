import { useEffect, useRef } from 'react';
import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import type { MachineStatusChangedPayload, MetricsUpdatedPayload, TaskCompletedPayload } from '@enterprise-it/shared';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import { useMachineStore } from '@/store/machineStore';
import { API_BASE } from '@/lib/api-client';

export function useMachineHub() {
  const token = useAuthStore((s) => s.token);
  const { setMachineStatus, setMachineMetrics, setHubConnection } = useMachineStore();
  const qc = useQueryClient();
  const connectionRef = useRef<ReturnType<HubConnectionBuilder['build']> | null>(null);

  useEffect(() => {
    if (!token) return;

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/machines?access_token=${token}`)
      .withAutomaticReconnect()
      .build();

    connectionRef.current = connection;

    connection.on('MachineStatusChanged', (payload: MachineStatusChangedPayload) => {
      setMachineStatus(payload.machineId, payload.status);
    });

    connection.on('MetricsUpdated', (payload: MetricsUpdatedPayload) => {
      setMachineMetrics(payload.machineId, payload);
    });

    connection.on('TaskCompleted', (payload: TaskCompletedPayload) => {
      const ok = payload.status === 'Completed';
      const label = `${payload.action} ${ok ? 'succeeded' : 'failed'}`;
      if (ok) toast.success(label, { description: payload.output ?? undefined });
      else    toast.error(label,   { description: payload.output ?? undefined });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['canvas'] });
    });

    connection.start()
      .then(() => setHubConnection(connection))
      .catch(console.error);

    return () => {
      setHubConnection(null);
      if (connection.state !== HubConnectionState.Disconnected) {
        connection.stop();
      }
    };
  }, [token, setMachineStatus, setMachineMetrics, setHubConnection, qc]);
}
