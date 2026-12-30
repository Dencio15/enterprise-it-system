using EnterpriseIT.Application.Features.Remote;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.SetRole;

public record SetUserRoleCommand(Guid UserId, string Role) : IRequest<Result>;

public class SetUserRoleCommandHandler(IUserRepository repo, ICurrentUser caller, IAuditService audit, ISender sender)
    : IRequestHandler<SetUserRoleCommand, Result>
{
    public async Task<Result> Handle(SetUserRoleCommand request, CancellationToken ct)
    {
        if (!Roles.IsValid(request.Role)) return Result.Fail("Choose a valid role.");
        // Also keeps at least one admin: the one making the change
        if (request.UserId == caller.Id) return Result.Fail("You cannot change your own role.");

        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");

        var before = user.Role;
        user.SetRole(request.Role);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("UserRoleChanged", "User", user.Id, details: $"username={user.Username} from={before} to={user.Role}", ct: ct);
        await sender.Send(new EndRemoteCommand("Your role was changed.", UserId: user.Id), ct);
        return Result.Ok();
    }
}
