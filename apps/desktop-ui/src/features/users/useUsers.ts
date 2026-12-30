import { signOut } from '@/features/auth/session';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Role, UserDto } from '@enterprise-it/shared';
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
    mutationFn: (body: { username: string; email: string; password: string; role: Role; employeeId?: string | null }) =>
      request<UserDto>('/api/users', { method: 'POST', body: JSON.stringify(body) }, token),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(`User "${u.username}" created`);
    },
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
  });
}

export function useActivateUser() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/users/${id}/activate`, { method: 'POST' }, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); toast.success('User can sign in again'); },
    onError: (e) => toast.error(e.message),
  });
}

export function useSetUserRole() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      request<void>(`/api/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }, token),
    onSuccess: () => toast.success('Role changed'),
    onError: (e) => toast.error(e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useChangePassword() {
  const token = useAuthStore((s) => s.token);
  return useMutation({
    mutationFn: ({ id, newPassword, currentPassword }: { id: string; newPassword: string; currentPassword?: string }) =>
      request<void>(`/api/users/${id}/password`, { method: 'PATCH', body: JSON.stringify({ newPassword, currentPassword }) }, token),
    onSuccess: (_, { id }) => {
      if (id === useAuthStore.getState().userId && token === useAuthStore.getState().token) {
        void signOut();
        toast.success('Password updated. Sign in again.');
      } else toast.success('Password updated');
    },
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
