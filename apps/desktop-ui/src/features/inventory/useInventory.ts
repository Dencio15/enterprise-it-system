import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InventoryItem, TaskDto } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useInventory() {
  const token = useAuthStore((s) => s.token);
  return useQuery<InventoryItem[]>({
    queryKey: ['inventory'],
    queryFn: () => request<InventoryItem[]>('/api/inventory', {}, token),
    enabled: !!token,
  });
}

/** Creates a task that moves the item to a PC, or takes it away with machineId null. */
export function useMoveInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; machineId: string | null; reason?: string }) =>
      request<TaskDto>(`/api/inventory/${id}/move`, { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
}

/** Sets the PC at once, without a task. Only for importing what already stands somewhere. */
export function useAssignInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, machineId }: { id: string; machineId: string | null }) =>
      request<void>(`/api/inventory/${id}/machine`, { method: 'PUT', body: JSON.stringify({ machineId }) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useCreateInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; type: string | null; serialNumber: string | null }) =>
      request<InventoryItem>('/api/inventory', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useUpdateInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name: string; type: string | null; serialNumber: string | null }) =>
      request<InventoryItem>(`/api/inventory/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useDeleteInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/api/inventory/${id}`, { method: 'DELETE' }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });
}
