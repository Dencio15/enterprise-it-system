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

    public async Task<IReadOnlyList<AppTask>> GetPagedAsync(int page, int pageSize, Guid? machineId = null, Domain.Enums.TaskStatus? status = null, string? search = null, CancellationToken ct = default)
    {
        return await Filter(machineId, status, search).Include(t => t.Machine).Include(t => t.CreatedBy)
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
    }

    public Task<int> GetCountAsync(Guid? machineId = null, Domain.Enums.TaskStatus? status = null, string? search = null, CancellationToken ct = default) =>
        Filter(machineId, status, search).CountAsync(ct);

    private IQueryable<AppTask> Filter(Guid? machineId, Domain.Enums.TaskStatus? status, string? search)
    {
        IQueryable<AppTask> q = db.Tasks;
        if (machineId.HasValue) q = q.Where(t => t.MachineId == machineId.Value);
        if (status.HasValue) q = q.Where(t => t.Status == status.Value);
        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(t => t.Machine.Hostname.ToLower().Contains(s) || t.Action.ToLower().Contains(s)
                || (t.CreatedBy != null && t.CreatedBy.Username.ToLower().Contains(s)));
        }
        return q;
    }

    public Task<bool> HasPendingAssignTasksForLayoutAsync(Guid layoutId, CancellationToken ct = default) =>
        db.Tasks.AnyAsync(t =>
            t.Action == "assign" &&
            (t.Status == Domain.Enums.TaskStatus.Pending || t.Status == Domain.Enums.TaskStatus.Running) &&
            t.Payload != null && t.Payload.Contains(layoutId.ToString()),
            ct);

    public async Task<IReadOnlyList<AppTask>> GetOpenItemMovesAsync(Guid machineId, CancellationToken ct = default) =>
        await db.Tasks.Where(t =>
            t.MachineId == machineId && (t.Action == "attach" || t.Action == "detach") &&
            (t.Status == Domain.Enums.TaskStatus.Pending || t.Status == Domain.Enums.TaskStatus.Running)).ToListAsync(ct);

    public Task<bool> HasOpenItemMoveAsync(Guid itemId, CancellationToken ct = default) =>
        db.Tasks.AnyAsync(t =>
            (t.Action == "attach" || t.Action == "detach") &&
            (t.Status == Domain.Enums.TaskStatus.Pending || t.Status == Domain.Enums.TaskStatus.Running) &&
            t.Payload != null && t.Payload.Contains(itemId.ToString()),
            ct);

    public Task<bool> HasOpenPlacementAsync(Guid machineId, CancellationToken ct = default) =>
        db.Tasks.AnyAsync(t =>
            t.MachineId == machineId &&
            (t.Action == "assign" || t.Action == "unassign") &&
            (t.Status == Domain.Enums.TaskStatus.Pending || t.Status == Domain.Enums.TaskStatus.Running),
            ct);

    public async Task AddAsync(AppTask task, CancellationToken ct = default) =>
        await db.Tasks.AddAsync(task, ct);

    public Task SaveChangesAsync(CancellationToken ct = default) =>
        db.SaveChangesAsync(ct);
}
