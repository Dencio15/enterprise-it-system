import { ReasonDialog } from './ReasonDialog';

interface Props {
  hostname: string;
  roomName: string;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
}

export function UnassignDialog({ hostname, roomName, onConfirm, onCancel }: Props) {
  return (
    <ReasonDialog title={`Take ${hostname} off its desk?`} action="Create task" placeholder="e.g. Needs repair" onConfirm={onConfirm} onCancel={onCancel}>
      A task is created to remove <b>{hostname}</b> from <b>{roomName}</b>. It moves to Unassigned when someone marks the task complete.
    </ReasonDialog>
  );
}
