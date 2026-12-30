using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface ICanvasRepository
{
    Task<IReadOnlyList<CanvasLayout>> GetAllAsync(CancellationToken ct = default);
    Task<CanvasLayout?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<CanvasLayout?> GetByDepartmentFloorAsync(string department, int floor, CancellationToken ct = default);
    Task AddAsync(CanvasLayout layout, CancellationToken ct = default);
    Task DeleteAsync(CanvasLayout layout, CancellationToken ct = default);
    Task<string?> CommitPlacementAsync(Guid machineId, Func<Task<string?>> stage, CancellationToken ct);
    Task SaveChangesAsync(CancellationToken ct = default);
}
