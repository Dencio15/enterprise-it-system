import { useMachineStore } from '@/store/machineStore';
import { useQuery } from '@tanstack/react-query';
import type { Machine } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useMachines() {
  const token = useAuthStore((s) => s.token);

  return useQuery<Machine[]>({
    queryKey: ['machines'],
    queryFn: async ({ signal }) => {
      const before = useMachineStore.getState().liveStatus;
      const machines = await request<Machine[]>('/api/machines', { signal }, token);
      // A poll repairs a missed event without replacing events received during the request.
      if (!signal.aborted && useAuthStore.getState().token === token &&
          before === useMachineStore.getState().liveStatus) {
        const liveStatus = Object.fromEntries(machines.map((m) => [m.id, m.status]));
        const liveMetrics = Object.fromEntries(Object.entries(useMachineStore.getState().liveMetrics)
          .filter(([id]) => liveStatus[id] === 'Online'));
        useMachineStore.setState({ liveStatus, liveMetrics });
      }
      return machines;
    },
    enabled: !!token,
    refetchInterval: 30_000,
  });
}
