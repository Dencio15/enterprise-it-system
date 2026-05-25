import type { MachineStatus, MachineMetrics } from '../contracts/models/machine.model';
import type { TaskStatus } from '../contracts/models/task.model';

export interface MachineStatusChangedPayload {
  machineId: string;
  status: MachineStatus;
  hostname?: string;
}

export interface MetricsUpdatedPayload extends MachineMetrics {}

export interface TaskCompletedPayload {
  taskId: string;
  machineId: string;
  action: string;
  status: TaskStatus;
  output: string | null;
}
