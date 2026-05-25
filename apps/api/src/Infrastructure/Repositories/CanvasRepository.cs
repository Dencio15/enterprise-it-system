using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class CanvasRepository(AppDbContext db) : ICanvasRepository
{
    public async Task<IReadOnlyList<CanvasLayout>> GetAllAsync(CancellationToken ct = default) =>
        await db.CanvasLayouts.OrderBy(c => c.Department).ThenBy(c => c.Floor).ToListAsync(ct);

    public Task<CanvasLayout?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.CanvasLayouts.FindAsync([id], ct).AsTask();

    public Task<CanvasLayout?> GetByDepartmentFloorAsync(string department, int floor, CancellationToken ct = default) =>
        db.CanvasLayouts.FirstOrDefaultAsync(c => c.Department == department && c.Floor == floor, ct);

    public async Task AddAsync(CanvasLayout layout, CancellationToken ct = default) =>
        await db.CanvasLayouts.AddAsync(layout, ct);

    public Task DeleteAsync(CanvasLayout layout, CancellationToken ct = default)
    {
        db.CanvasLayouts.Remove(layout);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
