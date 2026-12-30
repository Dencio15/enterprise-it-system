using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class MachineRepository(AppDbContext db) : IMachineRepository
{
    public async Task<IReadOnlyList<Machine>> GetAllAsync(CancellationToken ct = default) =>
        await db.Machines.Include(m => m.AssignedEmployee).OrderBy(m => m.Hostname).ToListAsync(ct);

    public Task<Machine?> GetByMacAddressAsync(string macAddress, CancellationToken ct = default) =>
        db.Machines.FirstOrDefaultAsync(m => m.MacAddress.ToUpper().Replace("-", "").Replace(":", "") == macAddress.Replace(":", ""), ct);

    public Task<Machine?> GetByTokenAsync(string token, CancellationToken ct = default) =>
        db.Machines.FirstOrDefaultAsync(m => m.MachineToken == token, ct);

    public Task<Machine?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Machines.FindAsync([id], ct).AsTask();

    public async Task AddAsync(Machine machine, CancellationToken ct = default) =>
        await db.Machines.AddAsync(machine, ct);

    public async Task StageDeleteWithHistoryAsync(Machine machine, CancellationToken ct = default)
    {
        // Metrics go with the PC through the foreign key; tasks are restricted, so they go first
        if (db.Database.CurrentTransaction == null) throw new InvalidOperationException("Deletion requires the placement transaction.");
        await db.Tasks.Where(t => t.MachineId == machine.Id).ExecuteDeleteAsync(ct);
        db.Machines.Remove(machine);
    }

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
