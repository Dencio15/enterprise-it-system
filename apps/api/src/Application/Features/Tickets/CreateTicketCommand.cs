using EnterpriseIT.Application.DTOs.Tickets;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tickets;

public record CreateTicketCommand(string Title, string? Details, string Category, bool Urgent) : IRequest<Result<TicketDto>>;

public class CreateTicketCommandHandler(ITicketRepository repo, IUserRepository users, IMachineRepository machines, ICurrentUser caller, IAuditService audit)
    : IRequestHandler<CreateTicketCommand, Result<TicketDto>>
{
    private const int MaxOpenPerAgent = 10;

    public async Task<Result<TicketDto>> Handle(CreateTicketCommand r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.Title)) return Result.Fail("Say in a few words what is wrong.");
        if (r.Title.Trim().Length > 150) return Result.Fail("Keep the title under 150 characters.");
        if (r.Details?.Length > 2000) return Result.Fail("Keep the details under 2000 characters.");
        if (!Ticket.Categories.Contains(r.Category)) return Result.Fail("Choose what it is about.");
        var user = caller.Id is { } id ? await users.GetByIdAsync(id, ct) : null;
        if (user is null) return Result.Fail("User not found.");
        if (caller.IsAgent && await repo.CountUnresolvedAsync(user.Id, ct) >= MaxOpenPerAgent)
            return Result.Fail($"You already have {MaxOpenPerAgent} open tickets. Wait until IT has solved some.");

        // The PC is filled in for them: the one they work on
        var pc = user.EmployeeId is { } employee ? (await machines.GetAllAsync(ct)).FirstOrDefault(m => m.AssignedEmployeeId == employee) : null;
        var ticket = Ticket.Create(r.Title.Trim(), string.IsNullOrWhiteSpace(r.Details) ? null : r.Details.Trim(), r.Category, r.Urgent, user.Id, pc?.Id);
        await repo.AddAsync(ticket, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Ticket.Created", "Ticket", ticket.Id, details: $"number={ticket.Number} title={ticket.Title}", ct: ct);
        return Result.Ok((await repo.GetAsync(ticket.Id, ct))!.ToDto());
    }
}
