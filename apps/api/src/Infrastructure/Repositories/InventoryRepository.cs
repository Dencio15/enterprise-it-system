using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class InventoryRepository(AppDbContext db) : IInventoryRepository
{
    public async Task<IReadOnlyList<Inventory>> GetAllAsync(CancellationToken ct = default) =>
        await db.Inventory
            .Include(i => i.AssignedEmployee)
            .OrderBy(i => i.Name)
            .ToListAsync(ct);

    public Task<Inventory?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Inventory
            .Include(i => i.AssignedEmployee)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

    public async Task AddAsync(Inventory item, CancellationToken ct = default) =>
        await db.Inventory.AddAsync(item, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);

    public Task DeleteAsync(Inventory item, CancellationToken ct = default)
    {
        db.Inventory.Remove(item);
        return Task.CompletedTask;
    }
}
