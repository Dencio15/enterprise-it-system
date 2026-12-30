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

  return useCallback(async (base: CanvasLayoutDto, layoutJson: string) => {
    const { id } = base;
    let version = base.updatedAt;
    let confirmed = base.layoutJson;
    const current = () => qc.getQueryData<CanvasLayoutDto[]>(['canvas'])?.find((l) => l.id === id);
    waiting.current.set(id, layoutJson);
    if (running.current.has(id)) return;
    running.current.add(id);
    let draft = layoutJson;
    try {
      while (waiting.current.has(id)) {
        await qc.cancelQueries({ queryKey: ['canvas'] });
        draft = waiting.current.get(id)!;
        waiting.current.delete(id);
        // Never borrow a newer timestamp from a background refresh for an older edit.
        if (current()?.updatedAt !== version) throw new ApiError(409, 'The plan changed.');
        patch(id, { layoutJson: draft });
        const saved = await request<CanvasLayoutDto>('/api/canvas/' + id,
          { method: 'PUT', body: JSON.stringify({ layoutJson: draft, clientUpdatedAt: version }) }, useAuthStore.getState().token);
        const latest = current();
        if (latest?.updatedAt !== version && latest?.updatedAt !== saved.updatedAt)
          throw new ApiError(409, 'The plan changed.');
        version = saved.updatedAt;
        confirmed = saved.layoutJson;
        patch(id, { updatedAt: version, layoutJson: waiting.current.get(id) ?? saved.layoutJson });
      }
    } catch (e) {
      const copy = waiting.current.get(id) ?? draft;
      waiting.current.delete(id);
      if (current()?.updatedAt === version) patch(id, { layoutJson: confirmed });
      toast.error(e instanceof ApiError && e.status === 409
        ? 'Plan changed. Review the latest version before reapplying edits.'
        : 'Save not confirmed. ' + (e instanceof Error ? e.message : 'Refresh and check the plan.'), {
        duration: Infinity,
        action: { label: 'Download draft', onClick: () => {
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([copy], { type: 'application/json' }));
          link.download = 'floor-plan-' + id + '.json';
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        } },
      });
      void qc.invalidateQueries({ queryKey: ['canvas'] });
    } finally {
      running.current.delete(id);
    }
  }, [qc]);
}
