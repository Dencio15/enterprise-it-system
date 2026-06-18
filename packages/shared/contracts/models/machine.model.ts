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
  notes: string | null;
  tags: string[];
  registeredAt: string;
  lastSeenAt: string | null;
}

export interface MachineMetrics {
  machineId: string;
  cpuPct: number | null;
  ramPct: number | null;
  diskGb: number | null;
  netUp: number | null;
  netDown: number | null;
}
