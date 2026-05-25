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
        db.Machines.FirstOrDefaultAsync(m => m.MacAddress == macAddress, ct);

    public Task<Machine?> GetByTokenAsync(string token, CancellationToken ct = default) =>
        db.Machines.FirstOrDefaultAsync(m => m.MachineToken == token, ct);

    public Task<Machine?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Machines.FindAsync([id], ct).AsTask();

    public async Task AddAsync(Machine machine, CancellationToken ct = default) =>
        await db.Machines.AddAsync(machine, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
