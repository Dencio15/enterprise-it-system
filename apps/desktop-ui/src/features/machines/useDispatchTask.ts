import { useState } from 'react';
import { request, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';
import type { TaskDto } from '@enterprise-it/shared';

export function useDispatchTask(machineId: string) {
  const token = useAuthStore((s) => s.token);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function dispatch(action: string, payload?: string): Promise<TaskDto | null> {
    setIsPending(true);
    setError(null);
    try {
      const task = await request<TaskDto>(
        `/api/machines/${machineId}/tasks`,
        { method: 'POST', body: JSON.stringify({ action, payload: payload ?? null }) },
        token,
      );
      return task;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.status === 409 ? 'Agent is offline.' : err.message);
      } else {
        setError('Request failed.');
      }
      return null;
    } finally {
      setIsPending(false);
    }
  }

  return { dispatch, isPending, error };
}
