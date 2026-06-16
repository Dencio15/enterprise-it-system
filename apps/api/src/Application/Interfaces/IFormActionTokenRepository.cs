using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IFormActionTokenRepository
{
    Task<FormActionToken?> GetByTokenAsync(string token, CancellationToken ct = default);
    Task AddAsync(FormActionToken token, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
