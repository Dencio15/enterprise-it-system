namespace EnterpriseIT.Application.DTOs.Audit;

public record AuditLogDto(long Id, string Action, string? EntityType, Guid? EntityId, string? Username, string? Details, DateTimeOffset PerformedAt);

public record PagedAuditDto(IReadOnlyList<AuditLogDto> Items, int Total);
