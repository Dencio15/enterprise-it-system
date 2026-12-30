using System.Text.Json;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;

namespace EnterpriseIT.Infrastructure.Services;

public class AuditService(AppDbContext db, ICurrentUser caller) : IAuditService
{
    public async Task LogAsync(string action, string? entityType = null, Guid? entityId = null,
        Guid? userId = null, string? details = null, CancellationToken ct = default)
    {
        // Details column is jsonb — ensure the value is valid JSON.
        // Plain strings (e.g. "action=assign machine=HOST") are wrapped as JSON strings.
        string? jsonDetails = null;
        if (details is not null)
        {
            try { JsonDocument.Parse(details); jsonDetails = details; }
            catch (JsonException) { jsonDetails = JsonSerializer.Serialize(details); }
        }

        var log = AuditLog.Create(action, entityType, entityId, userId ?? caller.Id, jsonDetails);
        await db.AuditLogs.AddAsync(log, ct);
        await db.SaveChangesAsync(ct);
    }
}
