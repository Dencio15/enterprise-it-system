import { useEffect } from 'react';
import { useMachineStore } from '@/store/machineStore';

export function useMachineSubscription(machineId: string | undefined) {
  const hubConnection  = useMachineStore((s) => s.hubConnection);
  const subscribe      = useMachineStore((s) => s.subscribeToMachine);
  const unsubscribe    = useMachineStore((s) => s.unsubscribeFromMachine);

  useEffect(() => {
    if (!machineId || !hubConnection) return;
    subscribe(machineId);
    return () => unsubscribe(machineId);
  }, [machineId, hubConnection, subscribe, unsubscribe]);
}
