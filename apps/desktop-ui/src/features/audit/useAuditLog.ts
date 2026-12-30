import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { PagedAuditDto } from '@enterprise-it/shared';
import { PAGE_SIZE } from '@/components/Pagination';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useAuditLog(page: number, search: string) {
  const token = useAuthStore((s) => s.token);
  return useQuery<PagedAuditDto>({
    queryKey: ['audit', page, search],
    queryFn: () => request<PagedAuditDto>(`/api/audit?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), q: search })}`, {}, token),
    enabled: !!token,
    placeholderData: keepPreviousData,
  });
}
