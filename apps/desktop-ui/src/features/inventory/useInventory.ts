import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InventoryItem } from '@enterprise-it/shared';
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

export interface InventoryBody {
  name: string;
  type: string | null;
  serialNumber: string | null;
  status: string | null;
  condition: string | null;
  vendor: string | null;
  purchasePrice: number | null;
  purchaseDate: string | null;
  warrantyExpiresAt: string | null;
  notes: string | null;
  assignedMachineId: string | null;
  assignedEmployeeId: string | null;
}

export function useCreateInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InventoryBody) =>
      request<InventoryItem>('/api/inventory', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventory'] }),
  });
}

export function useUpdateInventory() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & InventoryBody) =>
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
