using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class TicketRepository(AppDbContext db) : ITicketRepository
{
    private IQueryable<Ticket> Full => db.Tickets.Include(t => t.CreatedBy).ThenInclude(u => u.Employee).Include(t => t.AssignedTo).ThenInclude(u => u!.Employee).Include(t => t.Machine);

    public Task<Ticket?> GetAsync(Guid id, CancellationToken ct = default) => Full.FirstOrDefaultAsync(t => t.Id == id, ct);

    public async Task<(IReadOnlyList<Ticket> Items, int Total)> GetPagedAsync(int page, int pageSize, TicketStatus? status, string? search, Guid? createdById, CancellationToken ct = default)
    {
        var q = Full;
        if (createdById is not null) q = q.Where(t => t.CreatedById == createdById);
        if (status is not null) q = q.Where(t => t.Status == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().TrimStart('#').ToLower();
            q = q.Where(t => t.Title.ToLower().Contains(s) || t.Category.ToLower().Contains(s) || t.Number.ToString() == s
                || t.CreatedBy.Username.ToLower().Contains(s) || (t.Machine != null && t.Machine.Hostname.ToLower().Contains(s)));
        }
        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(t => t.Status == TicketStatus.Resolved).ThenByDescending(t => t.Urgent && t.Status != TicketStatus.Resolved).ThenByDescending(t => t.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return (items, total);
    }

    public Task<int> CountUnresolvedAsync(Guid createdById, CancellationToken ct = default) =>
        db.Tickets.CountAsync(t => t.CreatedById == createdById && t.Status != TicketStatus.Resolved, ct);

    public async Task AddAsync(Ticket ticket, CancellationToken ct = default) => await db.Tickets.AddAsync(ticket, ct);
    public Task SaveChangesAsync(CancellationToken ct = default) => db.SaveChangesAsync(ct);
}
