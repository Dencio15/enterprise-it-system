using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class FormActionTokenRepository(AppDbContext db) : IFormActionTokenRepository
{
    public Task<FormActionToken?> GetByTokenAsync(string token, CancellationToken ct = default) =>
        db.FormActionTokens.FirstOrDefaultAsync(t => t.Token == token, ct);

    public async Task AddAsync(FormActionToken token, CancellationToken ct = default) =>
        await db.FormActionTokens.AddAsync(token, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
