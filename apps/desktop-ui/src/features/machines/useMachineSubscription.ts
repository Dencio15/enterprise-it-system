import { useEffect } from 'react';
import { useMachineStore } from '@/store/machineStore';

export function useMachineSubscription(machineId: string | undefined) {
  useMachineSubscriptions(machineId ? [machineId] : []);
}

export function useMachineSubscriptions(machineIds: string[]) {
  // Joined so a new array with the same ids does not resubscribe
  const key = machineIds.join(',');
  const hubConnection  = useMachineStore((s) => s.hubConnection);
  const subscribe      = useMachineStore((s) => s.subscribeToMachine);
  const unsubscribe    = useMachineStore((s) => s.unsubscribeFromMachine);

  useEffect(() => {
    if (!key || !hubConnection) return;
    const ids = key.split(',');
    ids.forEach(subscribe);
    return () => ids.forEach(unsubscribe);
  }, [key, hubConnection, subscribe, unsubscribe]);
}
