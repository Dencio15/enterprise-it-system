export type TaskStatus = 'Pending' | 'Running' | 'Completed' | 'Failed';

export interface PagedTasksDto {
  items: TaskDto[];
  total: number;
}

export interface TaskDto {
  id: string;
  machineId: string;
  machineHostname: string | null;
  action: string;
  payload: string | null;
  status: TaskStatus;
  output: string | null;
  createdAt: string;
  updatedAt: string;
}
