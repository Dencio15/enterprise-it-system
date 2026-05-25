import { useQuery } from '@tanstack/react-query';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

export interface MetricPoint {
  recordedAt: string;
  cpuPct: number | null;
  ramPct: number | null;
  diskGb: number | null;
  netUpKbps: number | null;
  netDnKbps: number | null;
}

export function useMachineMetrics(machineId: string | undefined, limit = 60) {
  const token = useAuthStore((s) => s.token);
  return useQuery<MetricPoint[]>({
    queryKey: ['metrics', machineId, limit],
    queryFn: () => request<MetricPoint[]>(`/api/machines/${machineId}/metrics?limit=${limit}`, {}, token),
    enabled: !!token && !!machineId,
    refetchInterval: 10_000,
  });
}
