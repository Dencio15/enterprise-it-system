using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;

namespace EnterpriseIT.Infrastructure.Repositories;

public class UserSettingsRepository(AppDbContext db) : IUserSettingsRepository
{
    public Task<UserSettings?> GetByUserIdAsync(Guid userId, CancellationToken ct = default) =>
        db.UserSettings.FindAsync([userId], ct).AsTask();

    public async Task AddAsync(UserSettings settings, CancellationToken ct = default) =>
        await db.UserSettings.AddAsync(settings, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
