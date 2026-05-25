import { create } from 'zustand';
import type { TaskCompletedPayload } from '@enterprise-it/shared';

interface TaskState {
  recentResults: TaskCompletedPayload[];
  addCompletedTask: (payload: TaskCompletedPayload) => void;
  dismissTask: (taskId: string) => void;
}

export const useTaskStore = create<TaskState>()((set) => ({
  recentResults: [],
  addCompletedTask: (payload) =>
    set((s) => ({ recentResults: [payload, ...s.recentResults].slice(0, 20) })),
  dismissTask: (taskId) =>
    set((s) => ({ recentResults: s.recentResults.filter((t) => t.taskId !== taskId) })),
}));
