using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface ITaskRepository
{
    Task<AppTask?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetByMachineIdAsync(Guid machineId, int limit = 20, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetRecentAsync(int limit, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetPagedAsync(int page, int pageSize, Guid? machineId = null, CancellationToken ct = default);
    Task<int> GetCountAsync(Guid? machineId = null, CancellationToken ct = default);
    Task<bool> HasPendingAssignTasksForLayoutAsync(Guid layoutId, CancellationToken ct = default);
    Task AddAsync(AppTask task, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
