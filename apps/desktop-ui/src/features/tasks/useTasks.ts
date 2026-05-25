import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PagedTasksDto, TaskDto } from '@enterprise-it/shared';
import { toast } from 'sonner';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export function useTasks(page = 1, pageSize = 10) {
  const token = useAuthStore((s) => s.token);
  return useQuery<PagedTasksDto>({
    queryKey: ['tasks', page, pageSize],
    queryFn: () => request<PagedTasksDto>(`/api/tasks?page=${page}&pageSize=${pageSize}`, {}, token),
    enabled: !!token,
    refetchInterval: 15_000,
  });
}

export function useMachineTasks(machineId: string | undefined, page = 1, pageSize = 20) {
  const token = useAuthStore((s) => s.token);
  return useQuery<PagedTasksDto>({
    queryKey: ['tasks', 'machine', machineId, page, pageSize],
    queryFn: () => request<PagedTasksDto>(`/api/tasks?page=${page}&pageSize=${pageSize}&machineId=${machineId}`, {}, token),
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
