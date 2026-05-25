export interface InventoryItem {
  id: string;
  name: string;
  type: string | null;
  serialNumber: string | null;
  assignedMachineId: string | null;
  assignedAt: string | null;
  createdAt: string;
}
