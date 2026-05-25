using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class MetricsRepository(AppDbContext db) : IMetricsRepository
{
    public async Task<IReadOnlyList<MachineMetric>> GetRecentAsync(
        Guid machineId, int limit, CancellationToken ct = default) =>
        await db.MachineMetrics
            .Where(m => m.MachineId == machineId)
            .OrderByDescending(m => m.RecordedAt)
            .Take(limit)
            .ToListAsync(ct);
}
