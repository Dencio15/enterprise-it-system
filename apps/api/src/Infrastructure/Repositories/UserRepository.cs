using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class UserRepository(AppDbContext db) : IUserRepository
{
    public Task<User?> GetByUsernameAsync(string username, CancellationToken ct = default) =>
        db.Users.FirstOrDefaultAsync(u => u.Username == username, ct);

    public Task<bool> ExistsAsync(string username, string email, CancellationToken ct = default) =>
        db.Users.AnyAsync(u => u.Username == username || u.Email == email, ct);

    public async Task AddAsync(User user, CancellationToken ct = default) =>
        await db.Users.AddAsync(user, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
