export interface AuditLogDto {
  id: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  username: string | null;
  details: string | null;
  performedAt: string;
}

export interface PagedAuditDto {
  items: AuditLogDto[];
  total: number;
}
