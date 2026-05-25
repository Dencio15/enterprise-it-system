using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class TaskRepository(AppDbContext db) : ITaskRepository
{
    public Task<AppTask?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
        db.Tasks.FindAsync([id], ct).AsTask();

    public async Task<IReadOnlyList<AppTask>> GetByMachineIdAsync(Guid machineId, int limit = 20, CancellationToken ct = default) =>
        await db.Tasks
            .Include(t => t.Machine)
            .Where(t => t.MachineId == machineId)
            .OrderByDescending(t => t.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<AppTask>> GetRecentAsync(int limit, CancellationToken ct = default) =>
        await db.Tasks
            .Include(t => t.Machine)
            .OrderByDescending(t => t.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

    public async Task<IReadOnlyList<AppTask>> GetPagedAsync(int page, int pageSize, Guid? machineId = null, CancellationToken ct = default)
    {
        IQueryable<AppTask> q = db.Tasks.Include(t => t.Machine);
        if (machineId.HasValue) q = q.Where(t => t.MachineId == machineId.Value);
        return await q.OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
    }

    public Task<int> GetCountAsync(Guid? machineId = null, CancellationToken ct = default) =>
        machineId.HasValue
            ? db.Tasks.CountAsync(t => t.MachineId == machineId.Value, ct)
            : db.Tasks.CountAsync(ct);

    public Task<bool> HasPendingAssignTasksForLayoutAsync(Guid layoutId, CancellationToken ct = default) =>
        db.Tasks.AnyAsync(t =>
            t.Action == "assign" &&
            (t.Status == Domain.Enums.TaskStatus.Pending || t.Status == Domain.Enums.TaskStatus.Running) &&
            t.Payload != null && t.Payload.Contains(layoutId.ToString()),
            ct);

    public async Task AddAsync(AppTask task, CancellationToken ct = default) =>
        await db.Tasks.AddAsync(task, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
