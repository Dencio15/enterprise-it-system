import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

/** Changes to one PC's record. Refreshes the lists it affects. Confirm dialogs show errors themselves. */
function useMachineChange<T>(send: (vars: T, token: string | null) => Promise<void>, done: string, showError = true) {
  const token = useAuthStore((s) => s.token);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: T) => send(vars, token),
    onSuccess: () => {
      for (const key of ['machines', 'inventory', 'tasks']) qc.invalidateQueries({ queryKey: [key] });
      toast.success(done);
    },
    onError: (e) => { if (showError) toast.error(e.message); },
  });
}

export const useAssignEmployee = () => useMachineChange<{ id: string; employeeId: string | null }>(
  ({ id, employeeId }, token) => request(`/api/machines/${id}/employee`, { method: 'PUT', body: JSON.stringify({ employeeId }) }, token), 'Employee saved');

export const useResetMachineKey = () => useMachineChange<string>(
  (id, token) => request(`/api/machines/${id}/reset-key`, { method: 'POST' }, token), 'This PC can register again now', false);

export const useDeleteMachine = () => useMachineChange<string>(
  (id, token) => request(`/api/machines/${id}`, { method: 'DELETE' }, token), 'PC removed', false);
