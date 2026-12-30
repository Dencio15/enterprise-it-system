using EnterpriseIT.Application.DTOs.Audit;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EnterpriseIT.Infrastructure.Repositories;

public class AuditLogRepository(AppDbContext db) : IAuditLogRepository
{
    public async Task<PagedAuditDto> GetPagedAsync(int page, int pageSize, string? search, CancellationToken ct = default)
    {
        var q = from log in db.AuditLogs
                join user in db.Users on log.UserId equals user.Id into users
                from user in users.DefaultIfEmpty()
                select new { log, Username = (string?)user.Username };
        if (!string.IsNullOrEmpty(search))
        {
            var s = search.ToLower();
            q = q.Where(x => x.log.Action.ToLower().Contains(s) || (x.Username != null && x.Username.ToLower().Contains(s)));
        }
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(x => x.log.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new AuditLogDto(x.log.Id, x.log.Action, x.log.EntityType, x.log.EntityId, x.Username, x.log.Details, x.log.PerformedAt))
            .ToListAsync(ct);
        return new PagedAuditDto(items, total);
    }
}
