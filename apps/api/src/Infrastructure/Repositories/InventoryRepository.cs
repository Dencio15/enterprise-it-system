using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class InventoryRepository(AppDbContext db) : IInventoryRepository
{
    public async Task<IReadOnlyList<Inventory>> GetAllAsync(CancellationToken ct = default) =>
        await db.Inventory.OrderBy(i => i.Name).ToListAsync(ct);

    public async Task<IReadOnlyList<Inventory>> GetByMachineAsync(Guid machineId, CancellationToken ct = default) =>
        await db.Inventory.Where(i => i.AssignedMachineId == machineId).ToListAsync(ct);

    public Task<Inventory?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Inventory.FindAsync([id], ct).AsTask();

    public Task<bool> SerialExistsAsync(string serial, Guid? excludingId, CancellationToken ct = default) =>
        db.Inventory.AnyAsync(i => i.SerialNumber != null && i.SerialNumber.ToLower() == serial.ToLower() && i.Id != excludingId, ct);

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
