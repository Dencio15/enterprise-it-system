import { useQuery } from '@tanstack/react-query';
import type { Machine } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useMachines() {
  const token = useAuthStore((s) => s.token);

  return useQuery<Machine[]>({
    queryKey: ['machines'],
    queryFn: () => request<Machine[]>('/api/machines', {}, token),
    enabled: !!token,
    refetchInterval: 30_000,
  });
}
