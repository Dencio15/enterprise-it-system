using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IMachineRepository
{
    Task<IReadOnlyList<Machine>> GetAllAsync(CancellationToken ct = default);
    Task<Machine?> GetByMacAddressAsync(string macAddress, CancellationToken ct = default);
    Task<Machine?> GetByTokenAsync(string token, CancellationToken ct = default);
    Task<Machine?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task AddAsync(Machine machine, CancellationToken ct = default);
    /// <summary>Removes the PC with its tasks and metrics.</summary>
    Task StageDeleteWithHistoryAsync(Machine machine, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
