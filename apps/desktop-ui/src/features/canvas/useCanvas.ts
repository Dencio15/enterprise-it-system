import { useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CanvasLayoutDto } from '@enterprise-it/shared';
import { toast } from 'sonner';
import { ApiError, request } from '@/lib/api-client';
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
  });
}

/**
 * Saves plans one at a time. The server refuses a save that does not carry the time of the last one, so a second
 * change made while the first is still on its way has to wait and then use the new time.
 */
export function useCanvasSaver() {
  const qc = useQueryClient();
  const waiting = useRef(new Map<string, string>());
  const running = useRef(new Set<string>());

  const patch = (id: string, change: Partial<CanvasLayoutDto>) =>
    qc.setQueryData<CanvasLayoutDto[]>(['canvas'], (all) => all?.map((l) => l.id === id ? { ...l, ...change } : l));

  return useCallback(async (id: string, layoutJson: string) => {
    waiting.current.set(id, layoutJson);
    // A reload already on its way would bring back the plan from before this change
    await qc.cancelQueries({ queryKey: ['canvas'] });
    patch(id, { layoutJson: waiting.current.get(id) ?? layoutJson });
    if (running.current.has(id)) return;

    running.current.add(id);
    try {
      while (waiting.current.has(id)) {
        const json = waiting.current.get(id)!;
        waiting.current.delete(id);
        const clientUpdatedAt = qc.getQueryData<CanvasLayoutDto[]>(['canvas'])?.find((l) => l.id === id)?.updatedAt;
        const saved = await request<CanvasLayoutDto>(`/api/canvas/${id}`,
          { method: 'PUT', body: JSON.stringify({ layoutJson: json, clientUpdatedAt }) }, useAuthStore.getState().token);
        patch(id, { updatedAt: saved.updatedAt });
      }
    } catch (e) {
      waiting.current.delete(id);
      toast.error(e instanceof ApiError && e.status === 409
        ? 'Someone else changed this plan. It was reloaded, so please redo your last change.'
        : 'The plan could not be saved, so your last change was taken back.');
      await qc.invalidateQueries({ queryKey: ['canvas'] });
    } finally {
      running.current.delete(id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc]);
}
