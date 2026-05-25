using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IMetricsRepository
{
    Task<IReadOnlyList<MachineMetric>> GetRecentAsync(Guid machineId, int limit, CancellationToken ct = default);
}
