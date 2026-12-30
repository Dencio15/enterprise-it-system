using EnterpriseIT.Application.DTOs.Tickets;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tickets;

public record GetTicketsQuery(int Page, int PageSize, string? Status, string? Search) : IRequest<Result<PagedTicketsDto>>;

public class GetTicketsQueryHandler(ITicketRepository repo, ICurrentUser caller) : IRequestHandler<GetTicketsQuery, Result<PagedTicketsDto>>
{
    public async Task<Result<PagedTicketsDto>> Handle(GetTicketsQuery r, CancellationToken ct)
    {
        TicketStatus? status = Enum.TryParse<TicketStatus>(r.Status, true, out var parsed) ? parsed : null;
        // An agent only ever gets their own
        var (items, total) = await repo.GetPagedAsync(Math.Max(1, r.Page), Math.Clamp(r.PageSize, 1, 100), status, r.Search, caller.IsAgent ? caller.Id ?? Guid.Empty : null, ct);
        return Result.Ok(new PagedTicketsDto([.. items.Select(t => t.ToDto())], total));
    }
}

public static class TicketMappings
{
    public static TicketDto ToDto(this Ticket t) => new(
        t.Id, t.Number, t.Title, t.Details, t.Category, t.Urgent, t.Status.ToString(), t.Resolution,
        t.CreatedBy.Employee?.Name ?? t.CreatedBy.Username, t.AssignedTo?.Employee?.Name ?? t.AssignedTo?.Username, t.MachineId, t.Machine?.Hostname, t.CreatedAt, t.UpdatedAt);
}
