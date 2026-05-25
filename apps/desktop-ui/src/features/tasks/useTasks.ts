import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TaskDto } from '@enterprise-it/shared';
import { toast } from 'sonner';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useTasks(limit = 20) {
  const token = useAuthStore((s) => s.token);
  return useQuery<TaskDto[]>({
    queryKey: ['tasks', limit],
    queryFn: () => request<TaskDto[]>(`/api/tasks?limit=${limit}`, {}, token),
    enabled: !!token,
    refetchInterval: 15_000,
  });
}

export function useMachineTasks(machineId: string | undefined, limit = 20) {
  const token = useAuthStore((s) => s.token);
  return useQuery<TaskDto[]>({
    queryKey: ['tasks', 'machine', machineId, limit],
    queryFn: () => request<TaskDto[]>(`/api/tasks?machineId=${machineId}&limit=${limit}`, {}, token),
    enabled: !!token && !!machineId,
    refetchInterval: 15_000,
  });
}

export function useUpdateTaskStatus() {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, output }: { id: string; status: 'completed' | 'failed'; output?: string }) =>
      request<TaskDto>(`/api/tasks/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, output: output ?? null }),
      }, token),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['canvas'] });
      toast.success(vars.status === 'completed' ? 'Task marked as completed' : 'Task marked as failed');
    },
    onError: () => toast.error('Failed to update task status'),
  });
}
