import { useQuery } from '@tanstack/react-query';
import type { MachineAlert } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useMachineAlerts() {
  const token = useAuthStore((s) => s.token);
  return useQuery<MachineAlert[]>({
    queryKey: ['machines', 'alerts'],
    queryFn: () => request<MachineAlert[]>('/api/machines/alerts', {}, token),
    enabled: !!token,
    refetchInterval: 30_000,
  });
}
