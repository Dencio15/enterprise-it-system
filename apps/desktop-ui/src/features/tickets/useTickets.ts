import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagedTicketsDto, TicketDto, TicketStatus } from '@enterprise-it/shared';
import { PAGE_SIZE } from '@/components/Pagination';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

/** The same list as Ticket.Categories on the server. */
export const CATEGORIES = ['Headset', 'PC', 'Network', 'Software', 'Account', 'Other'] as const;

export function useTickets(page: number, status: string, search: string) {
  const token = useAuthStore((s) => s.token);
  return useQuery<PagedTicketsDto>({
    queryKey: ['tickets', page, status, search],
    queryFn: () => request<PagedTicketsDto>(`/api/tickets?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), status, q: search })}`, {}, token),
    enabled: !!token,
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
}

export function useCreateTicket() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; details: string | null; category: string; urgent: boolean }) =>
      request<TicketDto>('/api/tickets', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });
}

export function useUpdateTicket() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status: TicketStatus; resolution?: string }) =>
      request<TicketDto>(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, token),
    onSettled: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });
}
