export interface InventoryItem {
  id: string;
  name: string;
  type: string | null;
  serialNumber: string | null;
  status: string | null;
  condition: string | null;
  vendor: string | null;
  purchasePrice: number | null;
  purchaseDate: string | null;
  warrantyExpiresAt: string | null;
  notes: string | null;
  assignedMachineId: string | null;
  assignedAt: string | null;
  assignedEmployeeId: string | null;
  assignedEmployeeName: string | null;
  assignedToEmployeeAt: string | null;
  createdAt: string;
}
