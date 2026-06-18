import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Machine } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useMachineUpdate() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes, tags }: { id: string; notes: string | null; tags: string[] }) =>
      request<Machine>(`/api/machines/${id}`, { method: 'PATCH', body: JSON.stringify({ notes, tags }) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['machines'] }),
  });
}
