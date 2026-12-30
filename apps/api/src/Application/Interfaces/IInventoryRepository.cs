using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IInventoryRepository
{
    Task<IReadOnlyList<Inventory>> GetAllAsync(CancellationToken ct = default);
    Task<IReadOnlyList<Inventory>> GetByMachineAsync(Guid machineId, CancellationToken ct = default);
    Task<Inventory?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<bool> SerialExistsAsync(string serial, Guid? excludingId, CancellationToken ct = default);
    Task AddAsync(Inventory item, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
    Task DeleteAsync(Inventory item, CancellationToken ct = default);
}
