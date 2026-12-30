using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IUserRepository
{
    Task<IReadOnlyList<User>> GetAllAsync(CancellationToken ct = default);
    Task<User?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<User?> GetByIdWithEmployeeAsync(Guid id, CancellationToken ct = default);
    Task<User?> GetByUsernameAsync(string username, CancellationToken ct = default);
    Task<bool> ExistsAsync(string username, string email, Guid? excludingUserId = null, CancellationToken ct = default);
    /// <summary>One account per person.</summary>
    Task<bool> EmployeeHasAccountAsync(Guid employeeId, CancellationToken ct = default);
    Task AddAsync(User user, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
