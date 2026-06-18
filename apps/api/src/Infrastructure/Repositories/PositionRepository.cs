using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class PositionRepository(AppDbContext db) : IPositionRepository
{
    public async Task<IReadOnlyList<Position>> GetAllAsync(CancellationToken ct = default) =>
        await db.Positions.OrderBy(p => p.Name).ToListAsync(ct);
}
