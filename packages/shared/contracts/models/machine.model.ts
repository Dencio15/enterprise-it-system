export type MachineStatus = 'Pending' | 'Online' | 'Offline';
export type ContainerType = 'OneToOne' | 'OneToMany';

export interface Machine {
  id: string;
  hostname: string;
  macAddress: string;
  ipAddress: string | null;
  os: string | null;
  cpu: string | null;
  ramMb: number | null;
  status: MachineStatus;
  containerType: ContainerType;
  assignedEmployeeId: string | null;
  assignedEmployeeName: string | null;
  registeredAt: string;
  lastSeenAt: string | null;
}

/** Decided by the server. value: free % for disk, average % for cpu. since: last seen, for offline. */
export interface MachineAlert {
  machineId: string;
  hostname: string;
  kind: 'offline' | 'disk' | 'cpu';
  value: number | null;
  since: string | null;
}

export interface MachineMetrics {
  machineId: string;
  cpuPct: number | null;
  ramPct: number | null;
  diskGb: number | null;
  diskFreePct?: number | null;
  netUp: number | null;
  netDown: number | null;
}
