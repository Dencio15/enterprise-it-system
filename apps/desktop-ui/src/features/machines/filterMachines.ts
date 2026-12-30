import type { Machine, MachineStatus } from '@enterprise-it/shared';

/** Online machines first, then by name. The dashboard lists the ones that need a look. */
const ORDER: Record<MachineStatus, number> = { Online: 0, Pending: 1, Offline: 2 };

export function filterMachines(machines: Machine[], query: string, status: MachineStatus | null): Machine[] {
  const q = query.trim().toLowerCase();
  return machines
    .filter((m) => !status || m.status === status)
    .filter((m) => !q || [m.hostname, m.ipAddress, m.macAddress, m.assignedEmployeeName, m.os]
      .some((v) => v?.toLowerCase().includes(q)))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]
      || a.hostname.localeCompare(b.hostname, undefined, { numeric: true }));
}
