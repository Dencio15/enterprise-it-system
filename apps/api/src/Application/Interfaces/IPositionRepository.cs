using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IPositionRepository
{
    Task<IReadOnlyList<Position>> GetAllAsync(CancellationToken ct = default);
}
