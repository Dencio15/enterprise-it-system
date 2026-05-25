import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CanvasLayoutDto } from '@enterprise-it/shared';
import { toast } from 'sonner';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useCanvasLayouts() {
  const token = useAuthStore((s) => s.token);
  return useQuery<CanvasLayoutDto[]>({
    queryKey: ['canvas'],
    queryFn: () => request<CanvasLayoutDto[]>('/api/canvas', {}, token),
    enabled: !!token,
  });
}

export function useCreateCanvas() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { department: string; floor: number }) =>
      request<CanvasLayoutDto>('/api/canvas', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: (layout) => {
      qc.invalidateQueries({ queryKey: ['canvas'] });
      toast.success(`Layout created: ${layout.department} — Floor ${layout.floor}`);
    },
    onError: () => toast.error('Failed to create layout'),
  });
}

export function useDeleteCanvas() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/api/canvas/${id}`, { method: 'DELETE' }, token),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['canvas'] });
      toast.success('Layout deleted');
    },
    onError: () => toast.error('Failed to delete layout'),
  });
}

export function useSaveCanvas() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, layoutJson, clientUpdatedAt }: { id: string; layoutJson: string; clientUpdatedAt: string }) =>
      request<CanvasLayoutDto>(`/api/canvas/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ layoutJson, clientUpdatedAt }),
      }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canvas'] }),
    onError: (err) => {
      const msg = err instanceof Error && err.message.includes('409') ? 'Layout was modified elsewhere — please refresh.' : 'Failed to save layout';
      toast.error(msg);
    },
  });
}
