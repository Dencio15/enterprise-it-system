import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserSettingsDto } from '@enterprise-it/shared';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useUserSettings() {
  const token = useAuthStore((s) => s.token);
  return useQuery<UserSettingsDto>({
    queryKey: ['user-settings'],
    queryFn: () => request<UserSettingsDto>('/api/user-settings', {}, token),
    enabled: !!token,
  });
}

export function useUpsertUserSettings() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { gmailSender: string | null; gmailAppPass: string | null }) =>
      request<UserSettingsDto>('/api/user-settings', { method: 'PUT', body: JSON.stringify(body) }, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-settings'] }),
  });
}
