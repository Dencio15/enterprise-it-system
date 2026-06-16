using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IFormRepository
{
    Task<IReadOnlyList<Form>> GetAllAsync(CancellationToken ct = default);
    Task<Form?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<Form?> GetByIdWithEmployeeAsync(Guid id, CancellationToken ct = default);
    Task AddAsync(Form form, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
    Task DeleteAsync(Form form, CancellationToken ct = default);
}
