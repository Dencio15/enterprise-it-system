import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Employee } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useEmployees() {
  const token = useAuthStore((s) => s.token);
  return useQuery<Employee[]>({
    queryKey: ['employees'],
    queryFn: () => request<Employee[]>('/api/employees', {}, token),
    enabled: !!token,
  });
}

export function useCreateEmployee() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; department: string | null; email: string | null }) =>
      request<Employee>('/api/employees', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
}

export function useUpdateEmployee() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name: string; department: string | null; email: string | null }) =>
      request<Employee>(`/api/employees/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
}

export function useDeleteEmployee() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/api/employees/${id}`, { method: 'DELETE' }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });
}
