import { ReasonDialog } from './ReasonDialog';

interface Props {
  hostname: string;
  roomName: string;
  sourceRoomName?: string;
  displacedHostname?: string;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
}

export function AssignDialog({ hostname, roomName, sourceRoomName, displacedHostname, onConfirm, onCancel }: Props) {
  return (
    <ReasonDialog
      title={displacedHostname ? `Swap ${displacedHostname} for ${hostname}?` : sourceRoomName ? `Move ${hostname}?` : `Place ${hostname}?`}
      action="Create task" placeholder="e.g. New desk for the Finance team" required onConfirm={onConfirm} onCancel={onCancel}
    >
      A task is created to put <b>{hostname}</b> {sourceRoomName && <>from <b>{sourceRoomName}</b> </>}in <b>{roomName}</b>.
      {displacedHostname && <> <b>{displacedHostname}</b> goes back to Unassigned.</>}
      {' '}The desk shows as pending until someone marks the task complete.
    </ReasonDialog>
  );
}
