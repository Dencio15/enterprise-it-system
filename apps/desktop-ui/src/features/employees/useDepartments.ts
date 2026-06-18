import { useQuery } from '@tanstack/react-query';
import type { Department } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useDepartments() {
  const token = useAuthStore((s) => s.token);
  return useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: () => request<Department[]>('/api/departments', {}, token),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
}
