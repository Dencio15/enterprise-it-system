using EnterpriseIT.Application.DTOs.Tickets;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tickets;

/// <summary>InProgress: the caller takes it. Resolved: needs a sentence on what was done. Open: back in the queue.</summary>
public record UpdateTicketCommand(Guid Id, string Status, string? Resolution) : IRequest<Result<TicketDto>>;

public class UpdateTicketCommandHandler(ITicketRepository repo, ICurrentUser caller, IAuditService audit) : IRequestHandler<UpdateTicketCommand, Result<TicketDto>>
{
    public async Task<Result<TicketDto>> Handle(UpdateTicketCommand r, CancellationToken ct)
    {
        var ticket = await repo.GetAsync(r.Id, ct);
        if (ticket is null) return Result.Fail("Ticket not found.");
        if (caller.Id is not { } me) return Result.Fail("User not found.");

        switch (r.Status)
        {
            case nameof(TicketStatus.InProgress) when ticket.Status == TicketStatus.Open: ticket.Take(me); break;
            case nameof(TicketStatus.Resolved) when ticket.Status != TicketStatus.Resolved:
                if (string.IsNullOrWhiteSpace(r.Resolution)) return Result.Fail("Write in a few words how it was solved.");
                if (r.Resolution.Length > 1000) return Result.Fail("Keep it under 1000 characters.");
                ticket.Resolve(me, r.Resolution.Trim());
                break;
            case nameof(TicketStatus.Open) when ticket.Status != TicketStatus.Open: ticket.Reopen(); break;
            default: return Result.Fail("This ticket was changed already. Refresh the page.");
        }
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Ticket.Updated", "Ticket", ticket.Id, details: $"number={ticket.Number} status={ticket.Status}", ct: ct);
        return Result.Ok((await repo.GetAsync(ticket.Id, ct))!.ToDto());
    }
}
