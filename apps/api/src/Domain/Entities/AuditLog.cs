namespace EnterpriseIT.Domain.Entities;

public class AuditLog
{
    public long Id { get; private set; }
    public string Action { get; private set; } = default!;
    public string? EntityType { get; private set; }
    public Guid? EntityId { get; private set; }
    public Guid? UserId { get; private set; }
    public string? Details { get; private set; }
    public DateTimeOffset PerformedAt { get; private set; }

    private AuditLog() { }

    public static AuditLog Create(string action, string? entityType = null,
        Guid? entityId = null, Guid? userId = null, string? details = null)
    {
        return new AuditLog
        {
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            UserId = userId,
            Details = details,
            PerformedAt = DateTimeOffset.UtcNow
        };
    }
}
