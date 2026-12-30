import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormDto } from '@enterprise-it/shared';
import { API_BASE, handleUnauthorized, request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useFormPdf() {
  const token = useAuthStore((s) => s.token);
  return useMutation({
    mutationFn: async (id: string): Promise<string> => {
      const res = await fetch(`${API_BASE}/api/forms/${id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      handleUnauthorized(res.status, token);
      if (!res.ok) throw new Error('Failed to generate PDF');
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    },
  });
}

export function useForms() {
  const token = useAuthStore((s) => s.token);
  return useQuery<FormDto[]>({
    queryKey: ['forms'],
    queryFn: () => request<FormDto[]>('/api/forms', {}, token),
    enabled: !!token,
  });
}

export function useCreateForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { type: string; title: string; payload: string; employeeId: string | null }) =>
      request<FormDto>('/api/forms', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}

export function useUpdateForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title: string; payload: string; employeeId: string | null }) =>
      request<FormDto>(`/api/forms/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}

export function useSubmitForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<FormDto>(`/api/forms/${id}/submit`, { method: 'POST' }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}

export function useApproveForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      request<FormDto>(`/api/forms/${id}/approve`, { method: 'POST', body: JSON.stringify({ note }) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}

export function useRejectForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      request<FormDto>(`/api/forms/${id}/reject`, { method: 'POST', body: JSON.stringify({ note }) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}

export function useDeleteForm() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/api/forms/${id}`, { method: 'DELETE' }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
}
