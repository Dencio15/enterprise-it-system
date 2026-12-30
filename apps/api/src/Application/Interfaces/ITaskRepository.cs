using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface ITaskRepository
{
    Task<AppTask?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetByMachineIdAsync(Guid machineId, int limit = 20, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetRecentAsync(int limit, CancellationToken ct = default);
    Task<IReadOnlyList<AppTask>> GetPagedAsync(int page, int pageSize, Guid? machineId = null, Domain.Enums.TaskStatus? status = null, string? search = null, CancellationToken ct = default);
    Task<int> GetCountAsync(Guid? machineId = null, Domain.Enums.TaskStatus? status = null, string? search = null, CancellationToken ct = default);
    Task<bool> HasPendingAssignTasksForLayoutAsync(Guid layoutId, CancellationToken ct = default);
    /// <summary>Attach and detach tasks of this PC that are not finished.</summary>
    Task<IReadOnlyList<AppTask>> GetOpenItemMovesAsync(Guid machineId, CancellationToken ct = default);
    /// <summary>An attach or detach task for this item that is not finished.</summary>
    Task<bool> HasOpenItemMoveAsync(Guid itemId, CancellationToken ct = default);
    Task<bool> HasOpenPlacementAsync(Guid machineId, CancellationToken ct = default);
    Task AddAsync(AppTask task, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
