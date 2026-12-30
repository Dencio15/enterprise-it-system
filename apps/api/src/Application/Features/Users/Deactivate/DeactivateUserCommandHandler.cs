using EnterpriseIT.Application.Features.Remote;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Deactivate;

public class DeactivateUserCommandHandler(
    IUserRepository repo,
    ISender sender,
    IAuditService audit) : IRequestHandler<DeactivateUserCommand, Result>
{
    public async Task<Result> Handle(DeactivateUserCommand request, CancellationToken ct)
    {
        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");
        if (request.UserId == request.RequestedById)
            return Result.Fail("You cannot deactivate your own account.");

        user.Deactivate();
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("UserDeactivated", "User", user.Id, request.RequestedById,
            $"username={user.Username}", ct);
        await sender.Send(new EndRemoteCommand("Your account was turned off.", UserId: user.Id), ct);

        return Result.Ok();
    }
}
