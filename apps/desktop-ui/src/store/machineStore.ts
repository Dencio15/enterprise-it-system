import { create } from 'zustand';
import type { HubConnection } from '@microsoft/signalr';
import { HubConnectionState } from '@microsoft/signalr';
import type { MachineStatus, MachineMetrics } from '@enterprise-it/shared';

interface MachineState {
  liveStatus: Record<string, MachineStatus>;
  liveMetrics: Record<string, MachineMetrics>;
  hubConnection: HubConnection | null;
  setMachineStatus: (machineId: string, status: MachineStatus) => void;
  setMachineMetrics: (machineId: string, metrics: MachineMetrics) => void;
  setHubConnection: (conn: HubConnection | null) => void;
  subscribeToMachine: (machineId: string) => void;
  unsubscribeFromMachine: (machineId: string) => void;
}

export const useMachineStore = create<MachineState>()((set, get) => ({
  liveStatus: {},
  liveMetrics: {},
  hubConnection: null,
  setMachineStatus: (machineId, status) =>
    set((s) => {
      const liveStatus = { ...s.liveStatus, [machineId]: status };
      if (status === 'Online') return { liveStatus };
      const liveMetrics = { ...s.liveMetrics };
      delete liveMetrics[machineId];
      return { liveStatus, liveMetrics };
    }),
  setMachineMetrics: (machineId, metrics) =>
    set((s) => s.liveStatus[machineId] === 'Offline' ? s
      : { liveMetrics: { ...s.liveMetrics, [machineId]: metrics } }),
  // Status and numbers from before a lost connection may be wrong by now
  setHubConnection: (conn) => set(conn ? { hubConnection: conn } : { hubConnection: null, liveStatus: {}, liveMetrics: {} }),
  subscribeToMachine: (machineId) => {
    const conn = get().hubConnection;
    if (conn?.state === HubConnectionState.Connected) {
      conn.invoke('SubscribeToMachine', machineId).catch(() => {});
    }
  },
  unsubscribeFromMachine: (machineId) => {
    const conn = get().hubConnection;
    if (conn?.state === HubConnectionState.Connected) {
      conn.invoke('UnsubscribeFromMachine', machineId).catch(() => {});
    }
  },
}));
