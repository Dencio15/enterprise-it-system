import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { UserDto } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useUsers() {
  const token = useAuthStore((s) => s.token);
  return useQuery<UserDto[]>({
    queryKey: ['users'],
    queryFn: () => request<UserDto[]>('/api/users', {}, token),
    enabled: !!token,
  });
}

export function useCreateUser() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { username: string; email: string; password: string; employeeId?: string | null }) =>
      request<UserDto>('/api/users', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(`User "${u.username}" created`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to create user'),
  });
}

export function useDeactivateUser() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/api/users/${id}`, { method: 'DELETE' }, token),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success('User deactivated');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to deactivate user'),
  });
}

export function useChangePassword() {
  const token = useAuthStore((s) => s.token);
  return useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      request<void>(`/api/users/${id}/password`, { method: 'PATCH', body: JSON.stringify({ newPassword }) }, token),
    onSuccess: () => toast.success('Password updated'),
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to update password'),
  });
}

export function useUpdateProfile() {
  const token = useAuthStore((s) => s.token);
  const setUsername = useAuthStore((s) => s.setUsername);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, username, email }: { id: string; username: string; email: string }) =>
      request<UserDto>(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify({ username, email }) }, token),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setUsername(u.username);
      toast.success('Profile updated');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to update profile'),
  });
}
