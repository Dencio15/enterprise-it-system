using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class FormRepository(AppDbContext db) : IFormRepository
{
    public async Task<IReadOnlyList<Form>> GetAllAsync(CancellationToken ct = default) =>
        await db.Forms.Include(f => f.Employee).OrderByDescending(f => f.CreatedAt).ToListAsync(ct);

    public Task<Form?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Forms.FindAsync([id], ct).AsTask();

    public Task<Form?> GetByIdWithEmployeeAsync(Guid id, CancellationToken ct = default) =>
        db.Forms.Include(f => f.Employee).FirstOrDefaultAsync(f => f.Id == id, ct);

    public async Task AddAsync(Form form, CancellationToken ct = default) =>
        await db.Forms.AddAsync(form, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);

    public Task DeleteAsync(Form form, CancellationToken ct = default)
    {
        db.Forms.Remove(form);
        return Task.CompletedTask;
    }
}
