using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface ITicketRepository
{
    /// <summary>With the people and the PC loaded.</summary>
    Task<Ticket?> GetAsync(Guid id, CancellationToken ct = default);
    /// <summary>Urgent open ones first. createdById limits it to one person's tickets.</summary>
    Task<(IReadOnlyList<Ticket> Items, int Total)> GetPagedAsync(int page, int pageSize, TicketStatus? status, string? search, Guid? createdById, CancellationToken ct = default);
    Task<int> CountUnresolvedAsync(Guid createdById, CancellationToken ct = default);
    Task AddAsync(Ticket ticket, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}
