import type { MachineStatus, MachineMetrics } from '../contracts/models/machine.model';
import type { TaskStatus } from '../contracts/models/task.model';

export interface MachineStatusChangedPayload {
  machineId: string;
  status: MachineStatus;
  hostname?: string;
  lastSeenAt?: string;
  inventoryChanged?: boolean;
}

export interface MetricsUpdatedPayload extends MachineMetrics {}

export interface TaskCompletedPayload {
  taskId: string;
  machineId: string;
  action: string;
  status: TaskStatus;
  output: string | null;
}

export interface RemoteAllowedPayload { sessionId: string }
export interface RemoteEndedPayload { sessionId: string; reason: string }

/** One mouse or keyboard action. x and y go from 0 to 1 across the screen. code is KeyboardEvent.code. */
export type RemoteInputEvent =
  | { kind: 'move'; x: number; y: number }
  | { kind: 'down' | 'up'; button: number }
  | { kind: 'wheel'; delta: number }
  | { kind: 'key'; code: string; down: boolean };
