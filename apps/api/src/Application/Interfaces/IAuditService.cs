namespace EnterpriseIT.Application.Interfaces;

public interface IAuditService
{
    Task LogAsync(string action, string? entityType = null, Guid? entityId = null,
        Guid? userId = null, string? details = null, CancellationToken ct = default);
}
