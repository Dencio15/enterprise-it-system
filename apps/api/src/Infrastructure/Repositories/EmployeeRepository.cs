using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class EmployeeRepository(AppDbContext db) : IEmployeeRepository
{
    public async Task<IReadOnlyList<Employee>> GetAllAsync(CancellationToken ct = default) =>
        await db.Employees.OrderBy(e => e.LastName).ThenBy(e => e.FirstName).ToListAsync(ct);

    public Task<Employee?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Employees.FindAsync([id], ct).AsTask();

    public Task<bool> EmailExistsAsync(string email, Guid? excludingId, CancellationToken ct = default) =>
        db.Employees.AnyAsync(e => e.Email.ToLower() == email.ToLower() && e.Id != excludingId, ct);

    public async Task AddAsync(Employee employee, CancellationToken ct = default) =>
        await db.Employees.AddAsync(employee, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);

    public Task DeleteAsync(Employee employee, CancellationToken ct = default)
    {
        db.Employees.Remove(employee);
        return Task.CompletedTask;
    }
}
