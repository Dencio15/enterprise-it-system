using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IDepartmentRepository
{
    Task<IReadOnlyList<Department>> GetAllAsync(CancellationToken ct = default);
}
