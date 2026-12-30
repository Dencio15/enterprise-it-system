import { expect, test } from 'vitest';
import { useMachineStore } from './machineStore';

test('going offline clears live metrics and a delayed sample cannot restore them', () => {
  const store = useMachineStore.getState();
  const sample = { machineId: 'pc', cpuPct: 5, ramPct: 20, diskGb: 100, diskFreePct: 13, netUp: 1, netDown: 2 };
  store.setMachineStatus('pc', 'Online');
  store.setMachineMetrics('pc', sample);
  expect(useMachineStore.getState().liveMetrics.pc.diskFreePct).toBe(13);
  store.setMachineStatus('pc', 'Offline');
  store.setMachineMetrics('pc', sample);
  expect(useMachineStore.getState().liveMetrics.pc).toBeUndefined();
  store.setHubConnection(null);
  expect(useMachineStore.getState().liveStatus.pc).toBeUndefined();
});
