using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class UserRepository(AppDbContext db) : IUserRepository
{
    public async Task<IReadOnlyList<User>> GetAllAsync(CancellationToken ct = default) =>
        await db.Users.Include(u => u.Employee).OrderBy(u => u.CreatedAt).ToListAsync(ct);

    public Task<User?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task<User?> GetByIdWithEmployeeAsync(Guid id, CancellationToken ct = default) =>
        db.Users.Include(u => u.Employee).FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task<User?> GetByUsernameAsync(string username, CancellationToken ct = default) =>
        db.Users.FirstOrDefaultAsync(u => u.Username == username, ct);

    public Task<bool> ExistsAsync(string username, string email, Guid? excludingUserId = null, CancellationToken ct = default) =>
        db.Users.AnyAsync(u => (u.Username == username || u.Email == email) && u.Id != excludingUserId, ct);

    public Task<bool> EmployeeHasAccountAsync(Guid employeeId, CancellationToken ct = default) =>
        db.Users.AnyAsync(u => u.EmployeeId == employeeId, ct);

    public async Task AddAsync(User user, CancellationToken ct = default) =>
        await db.Users.AddAsync(user, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
