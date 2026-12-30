using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Activate;

public record ActivateUserCommand(Guid UserId) : IRequest<Result>;

public class ActivateUserCommandHandler(IUserRepository repo, IAuditService audit)
    : IRequestHandler<ActivateUserCommand, Result>
{
    public async Task<Result> Handle(ActivateUserCommand request, CancellationToken ct)
    {
        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");

        user.Activate();
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("UserActivated", "User", user.Id, details: $"username={user.Username}", ct: ct);
        return Result.Ok();
    }
}
