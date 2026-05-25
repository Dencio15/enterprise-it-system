import { create } from 'zustand';
import type { MachineStatus, MachineMetrics } from '@enterprise-it/shared';

interface MachineState {
  liveStatus: Record<string, MachineStatus>;
  liveMetrics: Record<string, MachineMetrics>;
  setMachineStatus: (machineId: string, status: MachineStatus) => void;
  setMachineMetrics: (machineId: string, metrics: MachineMetrics) => void;
}

export const useMachineStore = create<MachineState>()((set) => ({
  liveStatus: {},
  liveMetrics: {},
  setMachineStatus: (machineId, status) =>
    set((s) => ({ liveStatus: { ...s.liveStatus, [machineId]: status } })),
  setMachineMetrics: (machineId, metrics) =>
    set((s) => ({ liveMetrics: { ...s.liveMetrics, [machineId]: metrics } })),
}));
