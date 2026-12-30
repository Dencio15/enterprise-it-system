export type TicketStatus = 'Open' | 'InProgress' | 'Resolved';

export interface TicketDto {
  id: string;
  number: number;
  title: string;
  details: string | null;
  category: string;
  /** The person cannot work until this is fixed. */
  urgent: boolean;
  status: TicketStatus;
  resolution: string | null;
  createdByName: string;
  assignedToName: string | null;
  machineId: string | null;
  machineHostname: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PagedTicketsDto {
  items: TicketDto[];
  total: number;
}
