import { useQuery } from '@tanstack/react-query';
import type { Position } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function usePositions() {
  const token = useAuthStore((s) => s.token);
  return useQuery<Position[]>({
    queryKey: ['positions'],
    queryFn: () => request<Position[]>('/api/positions', {}, token),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
}
